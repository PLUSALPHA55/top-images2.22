// app/api/admin/girl-images/soft-delete/route.ts
import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

type Body = { id: string }

function isBody(v: unknown): v is Body {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  return typeof o.id === 'string'
}

export async function POST(req: Request) {
  const cookieStore = cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (name) => cookieStore.get(name)?.value } }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }

  const { data: adminRow } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!adminRow?.shop_id) {
    return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 })
  }
  const shopId = adminRow.shop_id as string

  const json: unknown = await req.json().catch(() => null)
  if (!isBody(json)) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 })
  }

  const { id } = json

  const { error } = await supabase
    .from('girl_images')
    .update({ is_active: false })
    .eq('shop_id', shopId)
    .eq('id', id)

  if (error) {
    return NextResponse.json({ ok: false, error: 'failed_to_soft_delete' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}