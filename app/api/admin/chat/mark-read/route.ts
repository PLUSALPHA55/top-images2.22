import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   POST : 既読更新（user）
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

    const { room_id } = body as Record<string, unknown>
    if (typeof room_id !== 'string') {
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
       既読更新
       ========================= */
    const { error } = await supabase
      .from('chat_room_participants')
      .update({ last_read_at: new Date().toISOString() })
      .eq('room_id', room_id)
      .eq('user_id', auth.user.id)

    if (error) {
      console.error('[chat/read:user]', error)
      return NextResponse.json(
        { error: 'failed to mark read' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('[chat/read:user]', e)
    return NextResponse.json(
      { error: 'failed' },
      { status: 500 }
    )
  }
}
