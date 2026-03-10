import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'

dayjs.extend(utc)
dayjs.extend(timezone)

const TIMEZONE = 'Asia/Tokyo'

// 型定義を更新
export type PutBody = {
  start_time?: string
  end_time?: string
  girl_id?: string | null
  course_id?: string | null
  total_price?: number | null
  manual_adjustment?: number | null
  channel?: string | null
  status?: 'pending' | 'confirmed' | 'canceled' | 'completed'
  nomination_type?: string | null
  shop_memo?: string | null
  customer?: { name?: string | null; phone?: string | null }
  option_ids?: string[]
}

/* =========================================================
   GET: 予約詳細の取得
   ========================================================= */
export async function GET(
  _req: Request,
  { params }: { params: { reservation_id: string } }
) {
  const supabase = createClient()
  const { reservation_id } = params

  const { data: reservation, error: resError } = await supabase
    .from('reservations')
    .select(`
      *,
      customer:customer_id ( id, name, phone ),
      girl:girl_id ( id, name ),
      course:course_id ( id, name, duration_minutes, base_price )
    `)
    .eq('id', reservation_id)
    .single()

  if (resError || !reservation) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 })
  }

  // 予約に紐づく現在のオプションを取得
  const { data: resOptions } = await supabase
    .from('reservation_options')
    .select('*')
    .eq('reservation_id', reservation_id)

  // ショップの有効な全オプションを取得
  const { data: availableOptions } = await supabase
    .from('shop_options')
    .select('*')
    .eq('shop_id', reservation.shop_id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  const details = (resOptions ?? []).map(o => ({
    option_id: o.option_id,
    option_name: o.name,
    price: o.extra_price
  }))

  const customerInfo = {
    id: reservation.customer_id,
    phone: reservation.customer_phone || (reservation.customer as any)?.phone || '',
    name: reservation.customer_name || (reservation.customer as any)?.name || 'ゲスト'
  }

  return NextResponse.json({
    reservation: {
      ...reservation,
      option_ids: details.map(d => d.option_id)
    },
    customer: customerInfo,
    details,
    selectedOptionIds: details.map(d => String(d.option_id)),
    availableOptions: availableOptions ?? [],
    visitLogs: [], // 必要に応じて別途ロジック追加
    stats: { visit_count: 0 }
  })
}

/* =========================================================
   PUT: 予約内容の更新
   ========================================================= */
export async function PUT(
  req: Request,
  { params }: { params: { reservation_id: string } }
) {
  const supabase = createClient()
  const { reservation_id } = params

  try {
    const body = (await req.json()) as PutBody
    
    // 1. まず現在の予約情報を取得して customer_id を特定する
    const { data: currentRes } = await supabase
      .from('reservations')
      .select('customer_id')
      .eq('id', reservation_id)
      .single()

    // 2. 顧客情報（名前）を更新する
    if (currentRes?.customer_id && body.customer?.name) {
      await supabase
        .from('customers')
        .update({ name: body.customer.name })
        .eq('id', currentRes.customer_id)
    }

// 3. 予約本体の更新
let formattedStartTime = undefined
let formattedEndTime = undefined

if (body.start_time) {
  formattedStartTime = dayjs(body.start_time).format()
}

if (body.course_id && formattedStartTime) {
  const { data: course } = await supabase
    .from('courses')
    .select('duration_minutes')
    .eq('id', body.course_id)
    .single()

  const duration = Number(course?.duration_minutes ?? 0)

  formattedEndTime = dayjs(formattedStartTime)
    .add(duration, 'minute')
    .format()
}

const updatePayload: any = {
  girl_id: body.girl_id,
  course_id: body.course_id,
  start_time: formattedStartTime,
  end_time: formattedEndTime,
  total_price: body.total_price,
  nomination_type: body.nomination_type,
  shop_memo: body.shop_memo,
  updated_at: dayjs().toISOString(),
}

// status が送られてきた場合だけ更新
if (body.status !== undefined) {
  updatePayload.status = body.status
}

const { error: updateError } = await supabase
  .from('reservations')
  .update(updatePayload)
  .eq('id', reservation_id)

if (updateError) throw updateError

    // 4. オプションの更新（削除 & 挿入）
    if (Array.isArray(body.option_ids)) {
      await supabase.from('reservation_options').delete().eq('reservation_id', reservation_id)
      
      if (body.option_ids.length > 0) {
        const { data: masters } = await supabase
          .from('shop_options')
          .select('*')
          .in('id', body.option_ids)

        if (masters && masters.length > 0) {
          const insertRows = masters.map(m => ({
            reservation_id,
            option_id: m.id,
            name: m.name,
            extra_price: m.price ?? 0,
            extra_duration_min: m.duration_minutes ?? 0
          }))
          await supabase.from('reservation_options').insert(insertRows)
        }
      }
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Update Error:', e)
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}