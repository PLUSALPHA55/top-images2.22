import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =====================================================
   共通: admin → shop_id 解決
   ===================================================== */
async function getShopId(supabase: ReturnType<typeof createClient>) {
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'unauthorized' as const }
  }

  const { data: admin, error } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error || !admin?.shop_id) {
    return { error: 'admin_not_found' as const }
  }

  return { shop_id: admin.shop_id }
}

/* =====================================================
   GET /api/admin/girl-images?girl_id=xxx
   キャスト画像一覧取得
   ===================================================== */
export async function GET(req: Request) {
  const supabase = createClient()

  /* ① girl_id */
  const { searchParams } = new URL(req.url)
  const girlId = searchParams.get('girl_id')

  if (!girlId) {
    return NextResponse.json(
      { ok: false, error: 'girl_id_required' },
      { status: 400 }
    )
  }

  /* ② shop_id */
  const shopResult = await getShopId(supabase)
  if ('error' in shopResult) {
    return NextResponse.json(
      { ok: false, error: shopResult.error },
      { status: shopResult.error === 'unauthorized' ? 401 : 403 }
    )
  }

  /* ③ 取得 */
  const { data, error } = await supabase
    .from('girl_images')
    .select('id, image_url, sort_order')
    .eq('girl_id', girlId)
    .eq('shop_id', shopResult.shop_id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    )
  }

  return NextResponse.json({
    ok: true,
    data: data ?? [],
  })
}

/* =====================================================
   POST /api/admin/girl-images
   保存ボタン用・一括同期
   ===================================================== */
export async function POST(req: Request) {
  const supabase = createClient()

  /* ① body */
  let body: {
    girl_id?: string
    images?: {
      image_url: string
      sort_order: number
    }[]
  }

  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'invalid_json' },
      { status: 400 }
    )
  }

  if (
    typeof body.girl_id !== 'string' ||
    !Array.isArray(body.images)
  ) {
    return NextResponse.json(
      { ok: false, error: 'invalid_args' },
      { status: 400 }
    )
  }

  /* ② shop_id */
  const shopResult = await getShopId(supabase)
  if ('error' in shopResult) {
    return NextResponse.json(
      { ok: false, error: shopResult.error },
      { status: shopResult.error === 'unauthorized' ? 401 : 403 }
    )
  }

  const girlId = body.girl_id
  const shopId = shopResult.shop_id

  /* =====================================================
     ③ トランザクション的処理
     ===================================================== */

  /* 3-1. 既存画像を一旦すべて inactive */
  const { error: deactivateError } = await supabase
    .from('girl_images')
    .update({ is_active: false })
    .eq('girl_id', girlId)
    .eq('shop_id', shopId)

  if (deactivateError) {
    return NextResponse.json(
      { ok: false, error: deactivateError.message },
      { status: 500 }
    )
  }

  /* 3-2. 新しい状態を insert（最大5枚は DB 制約） */
  const insertPayload = body.images.map(img => ({
    girl_id: girlId,
    shop_id: shopId,
    image_url: img.image_url,
    sort_order: img.sort_order,
    is_active: true,
  }))

  if (insertPayload.length > 0) {
    const { error: insertError } = await supabase
      .from('girl_images')
      .insert(insertPayload)

    if (insertError) {
      return NextResponse.json(
        { ok: false, error: insertError.message },
        { status: 400 }
      )
    }
  }

  return NextResponse.json({ ok: true })
}