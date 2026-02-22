import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* ======================================================
   型定義（API入力用）
====================================================== */
type IncomingCourse = {
  id?: string
  duration_minutes: number
  base_price: number
  sort_order: number
  label?: string
  is_active?: boolean
}

/* ======================================================
   GET
====================================================== */
export async function GET() {
  const supabase = createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id')
    .eq('owner_id', user.id)
    .single()

  if (shopError || !shop) {
    return NextResponse.json({ error: 'shop not found' }, { status: 404 })
  }

  const { data, error } = await supabase
    .from('courses')
    .select(
      'id, duration_minutes, base_price, sort_order, is_active, label'
    )
    .eq('shop_id', shop.id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data ?? [])
}

/* ======================================================
   POST（完全同期・論理削除型）
====================================================== */
export async function POST(req: Request) {
  const supabase = createClient()

  const body: unknown = await req.json()

  if (!Array.isArray(body)) {
    return NextResponse.json(
      { error: 'invalid payload' },
      { status: 400 }
    )
  }

  const courses = body as IncomingCourse[]

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id')
    .eq('owner_id', user.id)
    .single()

  if (shopError || !shop) {
    return NextResponse.json({ error: 'shop not found' }, { status: 404 })
  }

  /* ======================================================
     既存ID取得（activeのみ）
  ====================================================== */
  const { data: existingRows, error: existingError } =
    await supabase
      .from('courses')
      .select('id')
      .eq('shop_id', shop.id)

  if (existingError) {
    return NextResponse.json(
      { error: existingError.message },
      { status: 500 }
    )
  }

  const existingIds = existingRows?.map((c) => c.id) ?? []

  /* ======================================================
     正規化（絶対必要）
  ====================================================== */
  const sanitized = courses.map((c, index) => ({
    id: c.id,
    shop_id: shop.id,
    duration_minutes: Number(c.duration_minutes ?? 0),
    base_price: Number(c.base_price ?? 0),
    sort_order: index + 1,
    label: c.label ?? '',
    is_active: true,
  }))

  const incomingIds = sanitized
    .map((c) => c.id)
    .filter((id): id is string => Boolean(id))

  /* ======================================================
     論理削除（差分検出）
  ====================================================== */
  const deactivateIds = existingIds.filter(
    (id) => !incomingIds.includes(id)
  )

  if (deactivateIds.length > 0) {
    const { error } = await supabase
      .from('courses')
      .update({ is_active: false })
      .in('id', deactivateIds)

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }
  }

  /* ======================================================
     更新（bulk）
  ====================================================== */
  const updates = sanitized.filter((c) => c.id)

  for (const row of updates) {
    const { id, ...rest } = row

    const { error } = await supabase
      .from('courses')
      .update(rest)
      .eq('id', id!)

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }
  }

  /* ======================================================
     新規（bulk）
  ====================================================== */
  const inserts = sanitized
    .filter((c) => !c.id)
    .map(({ id, ...rest }) => rest)

  if (inserts.length > 0) {
    const { error } = await supabase
      .from('courses')
      .insert(inserts)

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }
  }

  return NextResponse.json({ ok: true })
}