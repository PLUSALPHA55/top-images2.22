import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   GET : チャットメッセージ一覧
   ========================= */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const room_id = searchParams.get('room_id')

  if (!room_id) {
    return NextResponse.json(
      { error: 'room_id required' },
      { status: 400 }
    )
  }

  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  /* =========================
     認証確認
     ========================= */
  const { data: auth, error: authError } =
    await supabase.auth.getUser()

  if (authError || !auth?.user) {
    return NextResponse.json(
      { error: 'unauthorized' },
      { status: 401 }
    )
  }

  /* =========================
     メッセージ取得
     ========================= */
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('room_id', room_id)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('[chat/messages]', error)
    return NextResponse.json(
      { error: 'failed to fetch messages' },
      { status: 500 }
    )
  }

  return NextResponse.json(data ?? [])
}
