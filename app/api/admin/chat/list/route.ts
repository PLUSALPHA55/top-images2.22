import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================================================
   GET : 管理画面チャットルーム一覧
   - 未読数込み（凍結RPC使用）
   - reservation_id がある場合は該当ルームのみ返す
   - 無い場合は全ルーム返す
========================================================= */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const reservationId = searchParams.get('reservation_id')

    const supabase = createClient()

    // 🔒 凍結済みRPC
    const { data, error } = await supabase.rpc(
      'admin_chat_rooms_with_unread'
    )

    if (error) {
      console.error('[admin/chat/list] rpc error', error)
      return NextResponse.json(
        { error: 'failed_to_fetch_chat_list' },
        { status: 500 }
      )
    }

    let rooms = data ?? []

    // ✅ reservation_id がある場合のみ絞り込み
    if (reservationId) {
      rooms = rooms.filter(
        (room: any) => room.reservation_id === reservationId
      )
    }

    return NextResponse.json({ rooms })

  } catch (err) {
    console.error('[admin/chat/list] unexpected error', err)
    return NextResponse.json(
      { error: 'unexpected_error' },
      { status: 500 }
    )
  }
}
