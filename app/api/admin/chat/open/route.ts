import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Body =
  | { reservation_id: string }
  | { girl_id: string; shop_id: string }

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

export async function POST(req: Request) {
  const supabase = createClient()

  let bodyUnknown: unknown
  try {
    bodyUnknown = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  if (!isRecord(bodyUnknown)) {
    return NextResponse.json({ error: 'invalid_body' }, { status: 400 })
  }

  const hasReservationId =
    typeof bodyUnknown.reservation_id === 'string' &&
    bodyUnknown.reservation_id.length > 0

  const hasGirlShop =
    typeof bodyUnknown.girl_id === 'string' &&
    bodyUnknown.girl_id.length > 0 &&
    typeof bodyUnknown.shop_id === 'string' &&
    bodyUnknown.shop_id.length > 0

  if (!hasReservationId && !hasGirlShop) {
    return NextResponse.json(
      { error: 'reservation_id or (girl_id, shop_id) is required' },
      { status: 400 }
    )
  }

  /* ===================================================
     1️⃣ reservation 起点（完全耐性版）
     =================================================== */
  if (hasReservationId) {
    const reservation_id = bodyUnknown.reservation_id as string

    // ① reservationからshop_id取得（RLS前提）
    const { data: reservation, error: resErr } = await supabase
      .from('reservations')
      .select('shop_id')
      .eq('id', reservation_id)
      .single()

    if (resErr || !reservation) {
      console.error('[chat/open] reservation fetch error', resErr)
      return NextResponse.json(
        { error: 'reservation_not_found' },
        { status: 404 }
      )
    }

    const shop_id = reservation.shop_id

    // ② 既存room検索
    const { data: existing } = await supabase
      .from('chat_rooms')
      .select('id')
      .eq('reservation_id', reservation_id)
      .limit(1)

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { room_id: existing[0].id },
        { status: 200 }
      )
    }

    // ③ 無ければ作成（unique制約あり）
    const { data: created, error: createErr } = await supabase
      .from('chat_rooms')
      .insert({
        reservation_id,
        shop_id,
        room_type: 'reservation',
      })
      .select('id')
      .single()

    // 🔥 race condition完全耐性
    if (createErr) {
      // 23505 = unique violation
      if (createErr.code === '23505') {
        const { data: fallback } = await supabase
          .from('chat_rooms')
          .select('id')
          .eq('reservation_id', reservation_id)
          .single()

        if (fallback) {
          return NextResponse.json(
            { room_id: fallback.id },
            { status: 200 }
          )
        }
      }

      console.error('[chat/open] create reservation room error', createErr)
      return NextResponse.json(
        { error: 'create_failed' },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { room_id: created.id },
      { status: 200 }
    )
  }

  /* ===================================================
     2️⃣ 即ヒメ（girl_id + shop_id 起点）
     =================================================== */

  const girl_id = bodyUnknown.girl_id as string
  const shop_id = bodyUnknown.shop_id as string

  const { data: existing } = await supabase
    .from('chat_rooms')
    .select('id')
    .eq('girl_id', girl_id)
    .eq('shop_id', shop_id)
    .is('reservation_id', null)
    .limit(1)

  if (existing && existing.length > 0) {
    return NextResponse.json(
      { room_id: existing[0].id },
      { status: 200 }
    )
  }

  const { data: created, error: createErr } = await supabase
    .from('chat_rooms')
    .insert({
      girl_id,
      shop_id,
      room_type: 'instant',
    })
    .select('id')
    .single()

  if (createErr) {
    console.error('[chat/open] create instant room error', createErr)
    return NextResponse.json(
      { error: 'create_failed' },
      { status: 500 }
    )
  }

  return NextResponse.json(
    { room_id: created.id },
    { status: 200 }
  )
}
