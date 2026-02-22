import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================================================
   共通：ログイン＆店舗取得
========================================================= */
async function getAuthShop() {
  const supabase = createClient()

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return {
      error: NextResponse.json({ error: 'unauthorized' }, { status: 401 }),
    }
  }

  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id')
    .eq('owner_id', user.id)
    .single()

  if (shopError || !shop) {
    return {
      error: NextResponse.json({ error: 'shop not found' }, { status: 404 }),
    }
  }

  return { supabase, shop }
}

/* =========================================================
   GET
========================================================= */
export async function GET() {
  const result = await getAuthShop()
  if ('error' in result) return result.error

  const { supabase, shop } = result

  const { data, error } = await supabase
    .from('shop_options')
    .select('*')
    .eq('shop_id', shop.id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) {
    console.error('GET error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data ?? [])
}

/* =========================================================
   POST（新規 / 更新 / 論理削除）
========================================================= */
export async function POST(req: Request) {
  const result = await getAuthShop()
  if ('error' in result) return result.error

  const { supabase, shop } = result
  const body = await req.json()

  const {
    id,
    name,
    price,
    sort_order,
    delete: isDelete,
  } = body

  /* ===== 論理削除 ===== */
  if (isDelete && id) {
    const { error } = await supabase
      .from('shop_options')
      .update({ is_active: false })
      .eq('id', id)
      .eq('shop_id', shop.id)

    if (error) {
      console.error('DELETE error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  }

  /* ===== 更新 ===== */
  if (id) {
    if (!name || typeof price !== 'number' || isNaN(price)) {
      return NextResponse.json({ error: 'invalid payload' }, { status: 400 })
    }

    const { error } = await supabase
      .from('shop_options')
      .update({
        name,
        price,
        sort_order: sort_order ?? 999,
      })
      .eq('id', id)
      .eq('shop_id', shop.id)

    if (error) {
      console.error('UPDATE error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  }

  /* ===== 新規作成 ===== */
  if (!name || typeof price !== 'number' || isNaN(price)) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 })
  }

  /* 同名チェック（active / inactive両方見る） */
  const { data: existing, error: checkError } = await supabase
    .from('shop_options')
    .select('id, is_active')
    .eq('shop_id', shop.id)
    .eq('name', name)
    .maybeSingle()

  if (checkError) {
    console.error('CHECK error:', checkError)
    return NextResponse.json({ error: checkError.message }, { status: 500 })
  }

  /* 既にアクティブ存在 → エラー */
  if (existing && existing.is_active) {
    return NextResponse.json(
      { error: '同じ名前のオプションが既に存在します' },
      { status: 400 }
    )
  }

  /* 非アクティブが存在 → 復活 */
  if (existing && !existing.is_active) {
    const { error } = await supabase
      .from('shop_options')
      .update({
        price,
        sort_order: sort_order ?? 999,
        is_active: true,
      })
      .eq('id', existing.id)

    if (error) {
      console.error('REVIVE error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  }

  /* 完全新規 */
  const { error } = await supabase
    .from('shop_options')
    .insert({
      shop_id: shop.id,
      name,
      price,
      sort_order: sort_order ?? 999,
      is_active: true,
    })

  if (error) {
    console.error('INSERT error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}

/* =========================================================
   PATCH（並び替え）
========================================================= */
export async function PATCH(req: Request) {
  const result = await getAuthShop()
  if ('error' in result) return result.error

  const { supabase, shop } = result
  const body = await req.json()

  const { items } = body

  if (!Array.isArray(items)) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 })
  }

  for (const item of items) {
    const { error } = await supabase
      .from('shop_options')
      .update({ sort_order: item.sort_order })
      .eq('id', item.id)
      .eq('shop_id', shop.id)

    if (error) {
      console.error('PATCH error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
  }

  return NextResponse.json({ ok: true })
}