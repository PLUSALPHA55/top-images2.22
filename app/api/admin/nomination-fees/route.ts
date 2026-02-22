// app/api/admin/nomination-fees/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAdminShopId } from '@/lib/admin/getShopId'

function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ ok: false, error: message, details: details ?? null }, { status })
}

type NominationType = 'free' | 'nomination' | 'main' | 'special'
const ALLOWED_TYPES: readonly NominationType[] = ['free', 'nomination', 'main', 'special'] as const

function isNominationType(v: unknown): v is NominationType {
  return typeof v === 'string' && (ALLOWED_TYPES as readonly string[]).includes(v)
}

type Row = {
  id: string
  shop_id: string
  type: NominationType
  display_name: string
  price: number
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

/* =========================
   GET｜一覧取得（配列返却）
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
    .from('shop_nomination_fees')
    .select('id, shop_id, type, display_name, price, sort_order, is_active, created_at, updated_at')
    .eq('shop_id', shop_id)
    .order('sort_order', { ascending: true })

  if (error) {
    return jsonError('shop_nomination_fees の取得に失敗しました', 500, {
      code: error.code,
      message: error.message,
    })
  }

  return NextResponse.json((data ?? []) as Row[])
}

/* =========================
   POST｜新規 / 更新（共通）
   - idあり：update（部分更新OK）
   - idなし：insert（必須チェック）
========================= */
type PostBody = {
  id?: string
  type?: unknown
  display_name?: unknown
  price?: unknown
  sort_order?: unknown
  is_active?: unknown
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

  const id = typeof body.id === 'string' ? body.id : undefined
  const is_active = typeof body.is_active === 'boolean' ? body.is_active : undefined
  const sort_order = typeof body.sort_order === 'number' && Number.isFinite(body.sort_order) ? body.sort_order : undefined
  const price = typeof body.price === 'number' && Number.isFinite(body.price) ? body.price : undefined

  // display_name は空文字禁止（ただし更新で触らない場合はOK）
  const display_name =
    typeof body.display_name === 'string' ? body.display_name.trim() : undefined

  // type は許可リストのみ
  const type = isNominationType(body.type) ? body.type : undefined

  // -----------------------
  // 更新（部分更新OK）
  // -----------------------
  if (id) {
    const patch: Record<string, unknown> = {}

    if (type) patch.type = type
    if (display_name !== undefined) {
      if (!display_name) return jsonError('display_name は必須です', 400)
      patch.display_name = display_name
    }
    if (price !== undefined) patch.price = price
    if (sort_order !== undefined) patch.sort_order = sort_order
    if (is_active !== undefined) patch.is_active = is_active

    if (Object.keys(patch).length === 0) return NextResponse.json({ ok: true })

    const { error } = await supabase
      .from('shop_nomination_fees')
      .update(patch)
      .eq('id', id)
      .eq('shop_id', shop_id)

    if (error) {
      return jsonError('保存に失敗しました', 500, { code: error.code, message: error.message })
    }

    return NextResponse.json({ ok: true })
  }

  // -----------------------
  // 新規（必須チェック）
  // -----------------------
  if (!type) return jsonError('type が不正です', 400)
  if (display_name === undefined || !display_name) return jsonError('display_name は必須です', 400)
  if (price === undefined) return jsonError('price は必須です', 400)

  const insertRow = {
    shop_id,
    type,
    display_name,
    price,
    sort_order: sort_order ?? 0,
    is_active: typeof body.is_active === 'boolean' ? body.is_active : true,
  }

  const { error } = await supabase.from('shop_nomination_fees').insert(insertRow)

  if (error) {
    return jsonError('保存に失敗しました', 500, { code: error.code, message: error.message })
  }

  return NextResponse.json({ ok: true })
}

/* =========================
   PATCH｜並び替え
   body: { items: [{ id, sort_order }] }
========================= */
type PatchBody = {
  items: Array<{ id: unknown; sort_order: unknown }>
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

  const updates = body.items
    .map((x) => ({
      id: typeof x.id === 'string' ? x.id : null,
      sort_order: typeof x.sort_order === 'number' && Number.isFinite(x.sort_order) ? x.sort_order : null,
    }))
    .filter((x): x is { id: string; sort_order: number } => !!x.id && x.sort_order !== null)
    .map((x) => ({ id: x.id, shop_id, sort_order: x.sort_order }))

  if (updates.length === 0) return NextResponse.json({ ok: true })

  const { error } = await supabase.from('shop_nomination_fees').upsert(updates)

  if (error) {
    return jsonError('並び替え保存に失敗しました', 500, { code: error.code, message: error.message })
  }

  return NextResponse.json({ ok: true })
}

/* =========================
   DELETE｜論理削除（is_active=false）
   body: { id }
========================= */
type DeleteBody = { id?: unknown }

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
  const id = typeof body.id === 'string' ? body.id : ''
  if (!id) return jsonError('id は必須です', 400)

  const { error } = await supabase
    .from('shop_nomination_fees')
    .update({ is_active: false })
    .eq('id', id)
    .eq('shop_id', shop_id)

  if (error) {
    return jsonError('削除に失敗しました', 500, { code: error.code, message: error.message })
  }

  return NextResponse.json({ ok: true })
}