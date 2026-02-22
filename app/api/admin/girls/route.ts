import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   GET: 一覧取得
========================= */
export async function GET() {
  const supabase = createClient()

  // ① ログイン中ユーザー取得（最重要）
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  // ② admins テーブルから shop_id を取得
  const { data: admin, error: adminError } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', user.id)
    .single()

  if (adminError || !admin) {
    return NextResponse.json(
      { ok: false, error: 'admin_not_found' },
      { status: 403 }
    )
  }

  // ③ girls を shop_id で取得
  const { data, error } = await supabase
    .from('girls')
    .select('id, name, is_active, sort_order')
    .eq('shop_id', admin.shop_id)
    .order('sort_order', { ascending: true })

  if (error) {
    return NextResponse.json(
      { ok: false, error: 'failed_to_fetch_girls' },
      { status: 500 }
    )
  }

  return NextResponse.json({
    ok: true,
    data: data ?? [],
  })
}

/* =========================
   POST: 新規作成
========================= */
export async function POST(req: Request) {
  const supabase = createClient()

  // ① 認証
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  // ② body 取得
  let body: { name?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'invalid_json' },
      { status: 400 }
    )
  }

  if (typeof body.name !== 'string' || body.name.trim() === '') {
    return NextResponse.json(
      { ok: false, error: 'name_required' },
      { status: 400 }
    )
  }

  // ③ admin → shop_id
  const { data: admin, error: adminError } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', user.id)
    .single()

  if (adminError || !admin) {
    return NextResponse.json(
      { ok: false, error: 'admin_not_found' },
      { status: 403 }
    )
  }

  // ④ sort_order を末尾に
  const { data: last } = await supabase
    .from('girls')
    .select('sort_order')
    .eq('shop_id', admin.shop_id)
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle()

  const nextSortOrder =
    typeof last?.sort_order === 'number'
      ? last.sort_order + 1
      : 1

  // ⑤ insert
  const { error } = await supabase
    .from('girls')
    .insert({
      shop_id: admin.shop_id,
      name: body.name.trim(),
      is_active: true,
      sort_order: nextSortOrder,
    })

  if (error) {
    return NextResponse.json(
      { ok: false, error: 'failed_to_create' },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true })
}
