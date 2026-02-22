import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   Next.js 15 params
   ========================= */
type Ctx = {
  params: Promise<{ room_id: string }>
}

/* =========================
   GET : メッセージ一覧
   ========================= */
export async function GET(
  _req: Request,
  { params }: Ctx
) {
  const { room_id } = await params

  if (!room_id) {
    return NextResponse.json(
      { error: 'room_id missing' },
      { status: 400 }
    )
  }

  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  const { data, error } = await supabase
    .from('chat_messages')
    .select('id, message, sender_type, created_at, is_read')
    .eq('room_id', room_id)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('[messages error]', error)
    return NextResponse.json(
      { error: 'failed to fetch messages' },
      { status: 500 }
    )
  }

  return NextResponse.json(data ?? [])
}
