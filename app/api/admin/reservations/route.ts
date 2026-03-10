import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { normalizePhone } from '@/lib/utils/normalizePhone'

/* =========================================================
   GET: 予約一覧（元の時間順を維持）
   ========================================================= */
export async function GET() {
  const supabase = createClient()

  try {
    const { data: auth, error: authError } = await supabase.auth.getUser()
    if (authError || !auth?.user)
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })

    const { data: shop } = await supabase
      .from('shops')
      .select('id')
      .eq('owner_id', auth.user.id)
      .single()

    if (!shop)
      return NextResponse.json({ error: 'SHOP_NOT_FOUND' }, { status: 400 })

    const { data, error } = await supabase
      .from('reservations')
      .select(`
        id,
        start_time,
        end_time,
        total_price,
        status,
        channel,
        course_name,
        price,
        girl:girl_id(id,name)
      `)
      .eq('shop_id', shop.id)
      .order('start_time', { ascending: false }) // 元の「接客開始時間順」を維持

    if (error)
      return NextResponse.json({ error: 'FETCH_FAILED' }, { status: 500 })

    return NextResponse.json({ reservations: data ?? [] })

  } catch {
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}

/* =========================================================
   POST: 予約作成（オプションのスナップショット保存を追加）
   ========================================================= */
export async function POST(req: Request) {
  const supabase = createClient()

  try {
    const { data: auth, error: authError } = await supabase.auth.getUser()
    if (authError || !auth?.user)
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })

    const body = await req.json()

    const {
      shop_id,
      name,
      phone,
      start_time,
      end_time,
      total_price,
      girl_id,
      course_id,
      status,
      channel,
      option_ids = [], // ★ オプションID配列の受け取り
      is_admin_force = false
    } = body

    if (!shop_id || !start_time || !end_time)
      return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })

    /* ===============================
        🔒 重複チェック
       =============================== */
    if (girl_id) {
      const { data: overlap } = await supabase
        .from('reservations')
        .select('id')
        .eq('shop_id', shop_id)
        .eq('girl_id', girl_id)
        .in('status', ['confirmed','pending'])
        .lt('start_time', end_time)
        .gt('end_time', start_time)
        .limit(1)

      if (overlap && overlap.length > 0)
        return NextResponse.json({ error: 'TIME_OVERLAP' }, { status: 409 })
    }

    /* ===============================
        顧客処理
       =============================== */
    let customerId: string | null = null
    if (phone?.trim()) {
      const normalized = normalizePhone(phone)
      if (!normalized)
        return NextResponse.json({ error: 'INVALID_PHONE' }, { status: 400 })

      const { data: customer } = await supabase
        .from('customers')
        .upsert(
          { shop_id, phone: normalized, name: name || 'ゲスト' },
          { onConflict: 'shop_id,phone' }
        )
        .select('id')
        .single()

      if (!customer)
        return NextResponse.json({ error: 'CUSTOMER_SYNC_FAILED' }, { status: 500 })

      customerId = customer.id

      // NGチェック
      if (girl_id && !is_admin_force) {
        const { data: ng } = await supabase
          .from('customer_ng_girls')
          .select('id')
          .eq('shop_id', shop_id)
          .eq('customer_id', customerId)
          .eq('girl_id', girl_id)
          .maybeSingle()

        if (ng)
          return NextResponse.json({ error: 'NG_CAST_BLOCKED' }, { status: 403 })
      }
    }

    /* ===============================
        🔥 コーススナップショット取得
       =============================== */
    let snapshot = {}
    if (course_id) {
      const { data: course } = await supabase
        .from('courses')
        .select('name, base_price')
        .eq('id', course_id)
        .single()

      if (course) {
        snapshot = { course_name: course.name, price: course.base_price }
      }
    }

    /* ===============================
        予約本体の作成
       =============================== */
    const { data: reservation, error } = await supabase
      .from('reservations')
      .insert({
        shop_id,
        customer_id: customerId,
        start_time,
        end_time,
        total_price: total_price ?? 0,
        status: status ?? 'confirmed',
        girl_id: girl_id ?? null,
        course_id: course_id ?? null,
        channel: channel ?? 'phone',
        ...snapshot
      })
      .select()
      .single()

    if (error || !reservation) {
      return NextResponse.json({ error: 'RESERVATION_CREATE_FAILED' }, { status: 500 })
    }

    /* ===============================
        ★ オプションの保存（今回の核心）
       =============================== */
    if (Array.isArray(option_ids) && option_ids.length > 0) {
      const { data: masters } = await supabase
        .from('shop_options')
        .select('*')
        .in('id', option_ids)

      if (masters && masters.length > 0) {
        const rows = masters.map(m => ({
          reservation_id: reservation.id,
          option_id: m.id,
          name: m.name,
          extra_price: m.price ?? 0,
          extra_duration_min: m.duration_minutes ?? 0
        }))
        await supabase.from('reservation_options').insert(rows)
      }
    }

    return NextResponse.json({ success: true, reservation })

  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}