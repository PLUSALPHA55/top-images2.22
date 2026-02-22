import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAdminShopId } from '@/lib/admin/getShopId'

function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ ok: false, error: message, details: details ?? null }, { status })
}

export async function GET(req: Request) {
  const supabase = createClient()

  // shop_id（正規ルート）
  let shop_id: string
  try {
    shop_id = await getAdminShopId()
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'UNAUTHORIZED'
    if (msg === 'UNAUTHORIZED') return jsonError('未ログインです', 401)
    if (msg === 'SHOP_NOT_FOUND') return jsonError('shop が見つかりません', 404)
    return jsonError('shop_id を取得できませんでした', 401, { message: msg })
  }

  const url = new URL(req.url)
  const girl_id = url.searchParams.get('girl_id')

  // 店舗側：有効なオプション一覧
  const shopOptionsRes = await supabase
    .from('shop_options')
    .select('id,name,sort_order')
    .eq('shop_id', shop_id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (shopOptionsRes.error) {
    return jsonError('shop_options の取得に失敗しました', 500, {
      code: shopOptionsRes.error.code,
      message: shopOptionsRes.error.message,
    })
  }

  // 女の子側：ONになっている option_id 一覧
  if (!girl_id) {
    return NextResponse.json({
      ok: true,
      shop_options: shopOptionsRes.data ?? [],
      girl_options: [],
    })
  }

  const girlOptionsRes = await supabase
    .from('girl_options')
    .select('option_id')
    .eq('shop_id', shop_id)
    .eq('girl_id', girl_id)

  if (girlOptionsRes.error) {
    return jsonError('girl_options の取得に失敗しました', 500, {
      code: girlOptionsRes.error.code,
      message: girlOptionsRes.error.message,
    })
  }

  return NextResponse.json({
    ok: true,
    shop_options: shopOptionsRes.data ?? [],
    girl_options: girlOptionsRes.data ?? [],
  })
}
