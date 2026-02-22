// app/api/admin/girl-images/reorder/route.ts
import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

type Body = {
  girl_id: string
  image_ids: string[]
}

function isBody(v: unknown): v is Body {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  if (typeof o.girl_id !== 'string') return false
  if (!Array.isArray(o.image_ids)) return false
  if (!o.image_ids.every((x) => typeof x === 'string')) return false
  return true
}

export async function POST(req: Request) {
  // ✅ supabase client（プロジェクトの既存パターンに合わせて）
  const cookieStore = cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { get: (name) => cookieStore.get(name)?.value } }
  )

  // ✅ admin の shop_id を取得（あなたの既存実装に合わせて差し替えてOK）
  // 既に getAdminShopId() があるならそれを使ってください（この route 内だけ差分でOK）
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }

  const { data: adminRow, error: adminError } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (adminError || !adminRow?.shop_id) {
    return NextResponse.json({ ok: false, error: 'forbidden' }, { status: 403 })
  }
  const shopId = adminRow.shop_id as string

  const json: unknown = await req.json().catch(() => null)
  if (!isBody(json)) {
    return NextResponse.json({ ok: false, error: 'invalid_body' }, { status: 400 })
  }

  const { girl_id, image_ids } = json

  // ✅ 空/重複ガード（重複は順序が壊れる）
  const uniq = new Set(image_ids)
  if (uniq.size !== image_ids.length) {
    return NextResponse.json({ ok: false, error: 'duplicate_image_ids' }, { status: 400 })
  }

  // ✅ 更新対象が「このshop_id + girl_id の active画像」だけであることを確認
  const { data: rows, error: listError } = await supabase
    .from('girl_images')
    .select('id')
    .eq('shop_id', shopId)
    .eq('girl_id', girl_id)
    .eq('is_active', true)

  if (listError) {
    return NextResponse.json({ ok: false, error: 'failed_to_list' }, { status: 500 })
  }

  const existingIds = new Set((rows ?? []).map((r) => r.id as string))
  for (const id of image_ids) {
    if (!existingIds.has(id)) {
      // 他店舗混入 / 別girl混入 / is_active=false混入 を全部弾く
      return NextResponse.json({ ok: false, error: 'invalid_image_id_in_list' }, { status: 400 })
    }
  }

  // ✅ ここから並び更新（1..n）
  // トランザクションが理想だが、差分最小で「順番通りに update」を採用
  // ※将来: RPC化（1回のSQLで更新）にできるが今は触らない
  for (let i = 0; i < image_ids.length; i++) {
    const id = image_ids[i]
    const sort_order = i + 1

    const { error: updError } = await supabase
      .from('girl_images')
      .update({ sort_order })
      .eq('shop_id', shopId)
      .eq('girl_id', girl_id)
      .eq('id', id)

    if (updError) {
      return NextResponse.json({ ok: false, error: 'failed_to_update_sort_order' }, { status: 500 })
    }
  }

  return NextResponse.json({ ok: true })
}