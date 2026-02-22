export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { insertSystemMessage } from '@/lib/chat/insertSystemMessage'

/* =========================
   POST
   ========================= */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'invalid body' },
        { status: 400 }
      )
    }

    const { reservation_id, is_noshow } = body as Record<string, unknown>

    if (typeof reservation_id !== 'string') {
      return NextResponse.json(
        { error: 'reservation_id required' },
        { status: 400 }
      )
    }

    // ✅ Supabase（同期・await しない）
    const supabase = createClient()

    /* =========================
       ① 予約をキャンセル状態に更新
       ========================= */
    const { data: reservation, error: updateError } = await supabase
      .from('reservations')
      .update({
        status: 'canceled',
        display_status: is_noshow === true ? 'noshow' : 'canceled',
      })
      .eq('id', reservation_id)
      .select('id, customer_id')
      .single()

    if (updateError || !reservation) {
      console.error('[reservation/cancel:update]', updateError)
      return NextResponse.json(
        { error: 'update failed' },
        { status: 500 }
      )
    }

    /* =========================
       ② 無断キャンセルなら noshow 加算
       ========================= */
    if (is_noshow === true && reservation.customer_id) {
      const { error: noshowError } = await supabase.rpc(
        'handle_customer_noshow',
        {
          p_customer_id: reservation.customer_id,
        }
      )

      if (noshowError) {
        console.error(
          '[reservation/cancel:handle_customer_noshow]',
          noshowError
        )
      }
    }

    /* =========================
       ③ チャットへ system メッセージ送信
       ========================= */
    const { data: room, error: roomError } = await supabase
      .from('chat_rooms')
      .select('id')
      .eq('reservation_id', reservation_id)
      .maybeSingle()

    if (roomError) {
      console.error('[reservation/cancel:chat_room]', roomError)
    }

    if (room) {
      await insertSystemMessage(
        supabase,
        room.id,
        is_noshow === true
          ? '予約が無断キャンセルされました。'
          : '予約がキャンセルされました。'
      )
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[reservation/cancel]', e)
    return NextResponse.json(
      { error: 'failed' },
      { status: 500 }
    )
  }
}
