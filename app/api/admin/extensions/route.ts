// app/api/admin/extensions/route.ts

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAdminShopId } from '@/lib/admin/getShopId'

function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { ok: false, error: message, details: details ?? null },
    { status }
  )
}

/* =========================
   GET｜延長一覧取得
   ========================= */
export async function GET() {
  const supabase = createClient()

  let shop_id: string
  try {
    shop_id = await getAdminShopId()
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'UNAUTHORIZED'
    if (msg === 'UNAUTHORIZED') return jsonError('未ログインです', 401)
    if (msg === 'SHOP_NOT_FOUND') return jsonError('shop が見つかりません', 404)
    return jsonError('shop_id を取得できませんでした', 401, { message: msg })
  }

  const { data, error } = await supabase
    .from('shop_extensions')
    .select('*')
    .eq('shop_id', shop_id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) {
    return jsonError('shop_extensions の取得に失敗しました', 500, {
      code: error.code,
      message: error.message,
    })
  }

  return NextResponse.json(data ?? [])
}

/* =========================
   POST｜新規 / 更新 / 復活
   ========================= */
type PostBody = {
  id?: string
  name?: string
  duration_minutes?: number | null
  price?: number | null
  sort_order?: number | null
}

export async function POST(req: Request) {
  const supabase = createClient()

  let shop_id: string
  try {
    shop_id = await getAdminShopId()
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'UNAUTHORIZED'
    if (msg === 'UNAUTHORIZED') return jsonError('未ログインです', 401)
    if (msg === 'SHOP_NOT_FOUND') return jsonError('shop が見つかりません', 404)
    return jsonError('shop_id を取得できませんでした', 401, { message: msg })
  }

  const body = (await req.json()) as PostBody

  const name = (body.name ?? '').trim()
  if (!name) return jsonError('name は必須です', 400)

  const duration_minutes = body.duration_minutes ?? null
  const price = body.price ?? null
  const sort_order = body.sort_order ?? 999

  /* ===== 更新（idあり） ===== */
  if (body.id) {
    const { error } = await supabase
      .from('shop_extensions')
      .update({
        name,
        duration_minutes,
        price,
        sort_order,
      })
      .eq('id', body.id)
      .eq('shop_id', shop_id)

    if (error) {
      return jsonError('更新に失敗しました', 500, {
        code: error.code,
        message: error.message,
      })
    }

    return NextResponse.json({ ok: true })
  }

  /* ===== 新規作成 or 復活 ===== */

  const { data: existing, error: checkError } = await supabase
    .from('shop_extensions')
    .select('id, is_active')
    .eq('shop_id', shop_id)
    .eq('name', name)
    .maybeSingle()

  if (checkError) {
    return jsonError('延長の重複チェックに失敗しました', 500, {
      code: checkError.code,
      message: checkError.message,
    })
  }

  /* activeが既にある */
  if (existing && existing.is_active) {
    return jsonError('同じ名前の延長が既に存在します', 400)
  }

  /* inactiveがある → 復活 */
  if (existing && !existing.is_active) {
    const { error } = await supabase
      .from('shop_extensions')
      .update({
        duration_minutes,
        price,
        sort_order,
        is_active: true,
      })
      .eq('id', existing.id)

    if (error) {
      return jsonError('復活に失敗しました', 500, {
        code: error.code,
        message: error.message,
      })
    }

    return NextResponse.json({ ok: true })
  }

  /* 完全新規 */
  const { error } = await supabase.from('shop_extensions').insert({
    shop_id,
    name,
    duration_minutes,
    price,
    sort_order,
    is_active: true,
  })

  if (error) {
    return jsonError('保存に失敗しました', 500, {
      code: error.code,
      message: error.message,
    })
  }

  return NextResponse.json({ ok: true })
}

/* =========================
   PATCH｜並び替え
   ========================= */
type PatchBody = {
  items: Array<{ id: string; sort_order: number }>
}

export async function PATCH(req: Request) {
  const supabase = createClient()

  let shop_id: string
  try {
    shop_id = await getAdminShopId()
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'UNAUTHORIZED'
    if (msg === 'UNAUTHORIZED') return jsonError('未ログインです', 401)
    if (msg === 'SHOP_NOT_FOUND') return jsonError('shop が見つかりません', 404)
    return jsonError('shop_id を取得できませんでした', 401, { message: msg })
  }

  const body = (await req.json()) as PatchBody
  if (!Array.isArray(body.items)) return jsonError('items が不正です', 400)

  for (const item of body.items) {
    const { error } = await supabase
      .from('shop_extensions')
      .update({ sort_order: item.sort_order })
      .eq('id', item.id)
      .eq('shop_id', shop_id)

    if (error) {
      return jsonError('並び替え保存に失敗しました', 500, {
        code: error.code,
        message: error.message,
      })
    }
  }

  return NextResponse.json({ ok: true })
}

/* =========================
   DELETE｜論理削除
   ========================= */
type DeleteBody = { id: string }

export async function DELETE(req: Request) {
  const supabase = createClient()

  let shop_id: string
  try {
    shop_id = await getAdminShopId()
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'UNAUTHORIZED'
    if (msg === 'UNAUTHORIZED') return jsonError('未ログインです', 401)
    if (msg === 'SHOP_NOT_FOUND') return jsonError('shop が見つかりません', 404)
    return jsonError('shop_id を取得できませんでした', 401, { message: msg })
  }

  const body = (await req.json()) as DeleteBody
  if (!body?.id) return jsonError('id は必須です', 400)

  const { error } = await supabase
    .from('shop_extensions')
    .update({ is_active: false })
    .eq('id', body.id)
    .eq('shop_id', shop_id)

  if (error) {
    return jsonError('削除に失敗しました', 500, {
      code: error.code,
      message: error.message,
    })
  }

  return NextResponse.json({ ok: true })
}