import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Params = {
  params: { girl_id: string }
}

export async function GET(_req: Request, { params }: Params) {
  const supabase = createClient()
  const { girl_id } = params

  // ✅ STEP: まずここで girl_id が正しく来てるか
  console.log('[DEBUG] GET /api/admin/girls/[girl_id]/images girl_id=', girl_id)

  const { data: auth, error: authError } = await supabase.auth.getUser()

  // ✅ auth 取得ログ（失敗時の切り分け）
  console.log('[DEBUG] auth.getUser', {
    hasUser: !!auth?.user,
    authError: authError?.message ?? null,
  })

  if (!auth?.user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const { data: admin, error: adminError } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', auth.user.id)
    .single()

  // ✅ admin / shop_id 確認ログ
  console.log('[DEBUG] admins lookup', {
    user_id: auth.user.id,
    adminFound: !!admin,
    shop_id: admin?.shop_id ?? null,
    adminError: adminError?.message ?? null,
  })

  if (!admin) {
    return NextResponse.json({ error: 'admin_not_found' }, { status: 403 })
  }

  // ✅ クエリ直前ログ（RLS/条件ミス切り分け）
  console.log('[DEBUG] query girl_images', {
    girl_id,
    shop_id: admin.shop_id,
  })

  const { data: images, error } = await supabase
    .from('girl_images')
    .select('id, image_url')
    .eq('girl_id', girl_id)
    .eq('shop_id', admin.shop_id)
    .is('deleted_at', null)
    .order('sort_order')

  // ✅ クエリ結果ログ（ここが最重要）
  console.log('[DEBUG] query result girl_images', {
    count: images?.length ?? 0,
    first: images?.[0] ?? null,
    error: error?.message ?? null,
  })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  return NextResponse.json(images ?? [])
}