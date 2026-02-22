import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: Request) {
  const supabase = createClient()

  const { data: auth } = await supabase.auth.getUser()
  if (!auth?.user) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }

  let body: { girl_id?: string; is_active?: boolean }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 })
  }

  if (
    typeof body.girl_id !== 'string' ||
    typeof body.is_active !== 'boolean'
  ) {
    return NextResponse.json({ ok: false, error: 'invalid_args' }, { status: 400 })
  }

  const { data: admin } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', auth.user.id)
    .maybeSingle()

  if (!admin?.shop_id) {
    return NextResponse.json({ ok: false, error: 'admin_not_found' }, { status: 403 })
  }

  const { error } = await supabase
    .from('girls')
    .update({ is_active: body.is_active })
    .eq('id', body.girl_id)
    .eq('shop_id', admin.shop_id)

  if (error) {
    return NextResponse.json({ ok: false, error: 'update_failed' }, { status: 400 })
  }

  return NextResponse.json({ ok: true })
}
