import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { normalizePhone } from '@/lib/utils/normalizePhone'

type Body = {
  girl_id: string | null
  course_id: string
  start: string
  end: string
  total_price: number
  nomination_type: 'free' | 'nomination' | 'main_nomination'
  name?: string
  phone?: string
  option_ids?: string[]
}

export async function POST(
  req: Request,
  ctx: { params: { shop_id: string } }
) {
  console.log("SHOP RESERVE API")   // ←ここに入れる

  const supabase = createClient()

  try {
    const shopId = ctx.params.shop_id
    const body = (await req.json()) as Body

console.log("course_id", body.course_id)

    // 0) バリデーション
    if (!shopId || !body.course_id || !body.start || !body.end) {
      return NextResponse.json({ error: 'BAD_REQUEST' }, { status: 400 })
    }

    const name = (body.name ?? '').trim()
    const normalizedPhone = body.phone ? normalizePhone(body.phone.trim()) : null
    if (!normalizedPhone) {
      return NextResponse.json({ error: 'PHONE_REQUIRED' }, { status: 400 })
    }

    // option_ids の正規化
    const optionIds = Array.isArray(body.option_ids)
      ? Array.from(new Set(body.option_ids.filter((v) => v && typeof v === 'string')))
      : []

    // 1) 顧客 upsert
    const { data: existingCustomer } = await supabase
      .from('customers')
      .select('id, name')
      .eq('shop_id', shopId)
      .eq('phone', normalizedPhone)
      .maybeSingle()

    let customerId: string
    if (!existingCustomer) {
      const { data: created, error: createError } = await supabase
        .from('customers')
        .insert({ shop_id: shopId, name: name || 'ゲスト', phone: normalizedPhone, is_active: true })
        .select('id').single()
      if (createError || !created) throw new Error('CUSTOMER_CREATE_FAILED')
      customerId = created.id
    } else {
      customerId = existingCustomer.id
      if (name && existingCustomer.name !== name) {
        await supabase.from('customers').update({ name }).eq('id', customerId)
      }
    }


// コース取得
const { data: course } = await supabase
  .from('courses')
  .select('name, duration_minutes')
  .eq('id', body.course_id)
  .single()

  // ==========================
// 予約重複チェック（事故防止）
// ==========================
const { data: overlapping, error: overlapError } = await supabase
  .from('reservations')
  .select('id')
  .eq('girl_id', body.girl_id)
  .in('status', ['pending', 'confirmed'])
  .lt('start_time', body.end)
  .gt('end_time', body.start)
  .limit(1)

if (overlapError) {
  console.error('[OVERLAP_CHECK_ERROR]', overlapError)
  return NextResponse.json(
    { error: 'CHECK_FAILED' },
    { status: 500 }
  )
}

if (overlapping && overlapping.length > 0) {
  return NextResponse.json(
    { error: 'TIME_SLOT_TAKEN' },
    { status: 409 }
  )
}

// 2) 予約作成
const { data: reservation, error: insertError } = await supabase
  .from('reservations')
  .insert({
    shop_id: shopId,
    girl_id: body.girl_id || null,
    course_id: body.course_id,

    course_name: course?.name ?? null,
    course_minutes: course?.duration_minutes ?? null,

    customer_id: customerId,
    start_time: body.start,
    end_time: body.end,
    total_price: body.total_price,
    nomination_type: body.nomination_type,
    status: 'pending',
    channel: 'web',
    display_status: 'pending',
    created_at: new Date().toISOString(),
  })
  .select('id')
  .single()

    if (insertError || !reservation) {
      console.error('[RESERVATION_INSERT_ERROR]', insertError)
      return NextResponse.json({ error: 'RESERVATION_CREATE_FAILED' }, { status: 500 })
    }

    const reservationId = reservation.id

    // 3) オプション保存（ここを重点的に修正・ログ強化）
    if (optionIds.length > 0) {
      console.log("🔍 [DEBUG] Received optionIds:", optionIds)

      const { data: shopOptions, error: shopOptionsError } = await supabase
        .from('shop_options')
        .select('id, name, price, duration_minutes')
        .in('id', optionIds)

      if (shopOptionsError) {
        console.error('[SHOP_OPTIONS_FETCH_ERROR]', shopOptionsError)
      } else if (shopOptions && shopOptions.length > 0) {
        const rows = shopOptions.map((opt) => ({
          reservation_id: reservationId,
          option_id: opt.id,
          name: opt.name,
          extra_price: opt.price ?? 0,
          extra_duration_min: opt.duration_minutes ?? 0,
          created_at: new Date().toISOString(),
        }))

        console.log("🔍 [DEBUG] Inserting into reservation_options:", rows)

        const { error: optionInsertError } = await supabase
          .from('reservation_options')
          .insert(rows)

        if (optionInsertError) {
          console.error('[RESERVATION_OPTIONS_INSERT_ERROR]', optionInsertError)
        }
      } else {
        console.warn("⚠️ [DEBUG] No matching shop_options found for IDs:", optionIds)
      }
    }

    return NextResponse.json({ ok: true, reservation_id: reservationId })
  } catch (e) {
    console.error('[RESERVE_ROUTE_ERROR]', e)
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}