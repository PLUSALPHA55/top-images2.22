import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { insertSystemMessage } from '@/lib/chat/insertSystemMessage'
import { logDtrConversion } from '@/lib/dtr/logDtrConversion'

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

    const { reservation_id } = body as Record<string, unknown>

    if (typeof reservation_id !== 'string') {
      return NextResponse.json(
        { error: 'reservation_id required' },
        { status: 400 }
      )
    }

    // ✅ Supabase（同期生成）
    const supabase = createClient()

    /* =========================
       ① 予約の現在状態を取得
       ========================= */
    const { data: before, error: beforeError } = await supabase
      .from('reservations')
      .select('id, status, shop_id, dtr_key')
      .eq('id', reservation_id)
      .single()

    if (beforeError || !before) {
      console.error('[reservation/confirm:before]', beforeError)
      return NextResponse.json(
        { error: 'reservation not found' },
        { status: 404 }
      )
    }

    const oldStatus = before.status
    const newStatus = 'confirmed'

    /* =========================
       ② 予約を確定
       ========================= */
    const { error: updateError } = await supabase
      .from('reservations')
      .update({ status: newStatus })
      .eq('id', reservation_id)

    if (updateError) {
      console.error('[reservation/confirm:update]', updateError)
      return NextResponse.json(
        { error: 'update failed' },
        { status: 500 }
      )
    }

    /* =========================
       ③ reservation_logs に記録
       ========================= */
    const { error: logError } = await supabase
      .from('reservation_logs')
      .insert({
        reservation_id,
        shop_id: before.shop_id,
        old_status: oldStatus,
        new_status: newStatus,
        actor_type: 'admin',
        actor_id: null,
        message: '予約を確定しました',

        // 恒久ルール
        change_reason: 'confirm',
        logic_version: 'v1',
        external_ref: null,
        is_active: true,
        display_status: newStatus,
        sort_order: 0,
        is_countable: true,
        error_code: null,
      })

    if (logError) {
      console.error('[reservation/confirm:log]', logError)
      return NextResponse.json(
        { error: 'log failed' },
        { status: 500 }
      )
    }

    /* =========================
       ④ DTR CVログ（失敗しても止めない）
       ========================= */
    if (typeof before.dtr_key === 'string') {
      await logDtrConversion({
        shopId: before.shop_id,
        reservationId: reservation_id,
        dtrKey: before.dtr_key,
      })
    }

    /* =========================
       ⑤ チャットに system message
       ========================= */
    const { data: room } = await supabase
      .from('chat_rooms')
      .select('id')
      .eq('reservation_id', reservation_id)
      .maybeSingle()

    if (room) {
      await insertSystemMessage(
        supabase,
        room.id,
        '予約が確定しました。'
      )
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[reservation/confirm]', e)
    return NextResponse.json(
      { error: 'failed' },
      { status: 500 }
    )
  }
}
