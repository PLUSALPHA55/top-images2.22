// app/api/admin/girls/soft-delete/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Body = {
  girl_id: string
}

export async function POST(req: Request) {
  const supabase = createClient()

  const { data: auth } = await supabase.auth.getUser()
  if (!auth?.user) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 })
  }

  if (!body.girl_id) {
    return NextResponse.json({ ok: false, error: 'invalid_args' }, { status: 400 })
  }

  const { data: adminRow } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', auth.user.id)
    .maybeSingle()

  if (!adminRow?.shop_id) {
    return NextResponse.json({ ok: false, error: 'admin_not_found' }, { status: 403 })
  }

  const { error } = await supabase
    .from('girls')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', body.girl_id)
    .eq('shop_id', adminRow.shop_id)
    .is('deleted_at', null)

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 400 })
  }

  return NextResponse.json({ ok: true })
}
