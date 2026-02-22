import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { normalizePhone } from '@/lib/utils/normalizePhone'

type PutBody = {
  start_time: string
  end_time: string
  girl_id: string | null
  course_id: string | null
  total_price: number
  channel: string | null
  status: 'pending' | 'confirmed' | 'canceled'
  cancel_reason?: string | null
  customer: {
    name: string
    phone: string
  }
  option_ids: string[]
  manual_adjustment: number
}

export async function PUT(
  req: Request,
  { params }: { params: { reservation_id: string } }
) {
  const supabase = createClient()
  const { reservation_id } = params

  try {
    /* =============================
       1️⃣ 認証確認
    ============================== */
    const { data: auth } = await supabase.auth.getUser()
    if (!auth?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
    }

    const body = (await req.json()) as PutBody

    /* =============================
       2️⃣ 既存予約取得（RLSが防壁）
    ============================== */
    const { data: existing } = await supabase
      .from('reservations')
      .select('*')
      .eq('id', reservation_id)
      .single()

    if (!existing) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
    }

    /* =============================
       3️⃣ 重複チェック
    ============================== */
    if (body.girl_id) {
      const { data: overlap } = await supabase
        .from('reservations')
        .select('id')
        .eq('shop_id', existing.shop_id)
        .eq('girl_id', body.girl_id)
        .neq('id', reservation_id)
        .in('status', ['confirmed', 'pending'])
        .lt('start_time', body.end_time)
        .gt('end_time', body.start_time)

      if (overlap && overlap.length > 0) {
        return NextResponse.json({ error: 'TIME_CONFLICT' }, { status: 409 })
      }
    }

    /* =============================
       4️⃣ 顧客統合
    ============================== */
    let customerId: string | null = null

    if (body.customer.phone?.trim()) {
      const normalizedPhone = normalizePhone(body.customer.phone)
      if (!normalizedPhone) {
        return NextResponse.json({ error: 'INVALID_PHONE' }, { status: 400 })
      }

      const { data: found } = await supabase
        .from('customers')
        .select('id')
        .eq('shop_id', existing.shop_id)
        .eq('phone', normalizedPhone)
        .maybeSingle()

      if (found) {
        customerId = found.id
      } else {
        const { data: inserted } = await supabase
          .from('customers')
          .insert({
            shop_id: existing.shop_id,
            name: body.customer.name || 'ゲスト',
            phone: normalizedPhone,
          })
          .select('id')
          .single()

        customerId = inserted?.id ?? null
      }
    }

    /* =============================
       5️⃣ 予約更新（UI確定値をそのまま保存）
    ============================== */

    const { error: updateError } = await supabase
      .from('reservations')
      .update({
        start_time: body.start_time ?? existing.start_time,
        end_time: body.end_time ?? existing.end_time,
        girl_id: body.girl_id ?? existing.girl_id,
        course_id: body.course_id ?? existing.course_id,
        total_price: body.total_price, // ← APIで再計算しない
        manual_adjustment: body.manual_adjustment ?? 0,
        channel: body.channel ?? existing.channel,
        status: body.status ?? existing.status,
        cancel_reason:
          body.cancel_reason !== undefined
            ? body.cancel_reason
            : existing.cancel_reason,
        customer_id: customerId ?? existing.customer_id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', reservation_id)

    if (updateError) {
      return NextResponse.json({ error: 'UPDATE_FAILED' }, { status: 500 })
    }

    /* =============================
       6️⃣ オプション再構築
    ============================== */
    await supabase
      .from('reservation_options')
      .delete()
      .eq('reservation_id', reservation_id)

    if (body.option_ids?.length > 0) {
      await supabase.from('reservation_options').insert(
        body.option_ids.map((id) => ({
          reservation_id,
          option_id: id,
        }))
      )
    }

    /* =============================
       7️⃣ ステータス変更ログ
    ============================== */
    if (existing.status !== body.status) {
      await supabase.from('rule_logs').insert({
        shop_id: existing.shop_id,
        reservation_id,
        rule_type: 'status_change',
        before_value: existing.status,
        after_value: body.status,
        actor_type: 'admin',
        actor_id: auth.user.id,
        change_reason: body.cancel_reason ?? null,
        logic_version: 1,
        created_at: new Date().toISOString(),
      })
    }

    /* =============================
       8️⃣ 顧客統計再計算（現仕様3択対応）
    ============================== */
    if (customerId) {
      const { data: statsRows } = await supabase
        .from('reservations')
        .select('status, total_price')
        .eq('shop_id', existing.shop_id)
        .eq('customer_id', customerId)

      if (statsRows) {
        const visitCount = statsRows.filter(
          (r) => r.status === 'confirmed'
        ).length

        const cancelCount = statsRows.filter(
          (r) => r.status === 'canceled'
        ).length

        const totalSpent = statsRows
          .filter((r) => r.status === 'confirmed')
          .reduce((sum, r) => sum + (r.total_price ?? 0), 0)

        let creditScore = 100
        creditScore -= cancelCount * 5
        if (visitCount >= 5) creditScore += 5
        if (visitCount >= 10) creditScore += 10
        creditScore = Math.max(0, Math.min(120, creditScore))

        await supabase.from('customer_stats').upsert(
          {
            shop_id: existing.shop_id,
            customer_id: customerId,
            visit_count: visitCount,
            cancel_count: cancelCount,
            total_spent: totalSpent,
            ltv: totalSpent,
            credit_score: creditScore,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'shop_id,customer_id' }
        )
      }
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
