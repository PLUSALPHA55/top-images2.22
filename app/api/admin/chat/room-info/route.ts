import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   GET
   ========================= */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const roomId = searchParams.get('room_id')

  if (!roomId) {
    return NextResponse.json(
      { error: 'room_id required' },
      { status: 400 }
    )
  }

  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  /* =========================
     ① チャットルーム取得
     ========================= */
  const { data: room, error: roomError } = await supabase
    .from('chat_rooms')
    .select('reservation_id')
    .eq('id', roomId)
    .single()

  if (roomError || !room?.reservation_id) {
    // 即ヒメ or 紐づきなし
    return NextResponse.json({ reservation: null })
  }

  /* =========================
     ② 予約情報取得
     ========================= */
  const { data: reservation, error: reservationError } = await supabase
    .from('reservations')
    .select(`
      id,
      start_at,
      end_at,
      status,
      customers(name),
      girls(name),
      courses(name)
    `)
    .eq('id', room.reservation_id)
    .single()

  if (reservationError) {
    console.error('[room-info]', reservationError)
    return NextResponse.json({ reservation: null })
  }

  return NextResponse.json({ reservation })
}
