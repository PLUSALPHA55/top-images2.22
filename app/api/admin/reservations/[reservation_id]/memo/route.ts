import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(
  req: Request,
  { params }: { params: { reservation_id: string } }
) {
  try {
    const supabase = createClient()

    const { data: auth } = await supabase.auth.getUser()
    if (!auth?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
    }

    const body = await req.json()
    const { shop_memo } = body

    if (typeof shop_memo !== 'string') {
      return NextResponse.json({ error: 'INVALID_BODY' }, { status: 400 })
    }

    const { error } = await supabase
      .from('reservations')
      .update({
        shop_memo,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.reservation_id)

    if (error) {
      console.error('[MEMO_UPDATE_ERROR]', error)
      return NextResponse.json({ error: 'UPDATE_FAILED' }, { status: 500 })
    }

    return NextResponse.json({ ok: true })

  } catch (err: any) {
    console.error('[MEMO_API_CRITICAL]', err)
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
