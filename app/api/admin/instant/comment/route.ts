import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function PATCH(req: Request) {
  const supabase = createClient()

  try {
    const { data: auth } = await supabase.auth.getUser()
    if (!auth?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
    }

    const body = await req.json()
    const { girl_id, comment } = body as {
      girl_id: string
      comment: string
    }

    if (!girl_id) {
      return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
    }

    const { error } = await supabase
      .from('girls')
      .update({ instant_comment: comment })
      .eq('id', girl_id)

    if (error) {
      console.error('[INSTANT_COMMENT_UPDATE_ERROR]', error)
      return NextResponse.json({ error: 'UPDATE_FAILED' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('[INSTANT_COMMENT_FATAL]', e)
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
