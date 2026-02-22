import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   POST : メッセージ送信（admin）
   ========================= */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 })
  }

  const { room_id, message } = body as Record<string, unknown>

  if (typeof room_id !== 'string' || typeof message !== 'string') {
    return NextResponse.json({ error: 'invalid params' }, { status: 400 })
  }

  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  /* =========================
     認証確認（admin）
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
     メッセージ送信
     ========================= */
  const { error } = await supabase
    .from('chat_messages')
    .insert({
      room_id,
      sender_type: 'admin',
      sender_id: auth.user.id,
      message,
    })

  if (error) {
    console.error('[chat/send]', error)
    return NextResponse.json(
      { error: 'failed' },
      { status: 500 }
    )
  }

  return NextResponse.json({ success: true })
}
