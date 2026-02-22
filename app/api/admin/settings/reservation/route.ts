import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =====================
   GET：現在設定の取得
===================== */
export async function GET() {
  const supabase = createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (!user || authError) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  // 🔑 現在の店舗を1件取得（multi-tenant正解）
  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id')
    .limit(1)
    .maybeSingle()

  if (!shop || shopError) {
    return NextResponse.json({ error: 'shop not found' }, { status: 400 })
  }

  const { data: settings } = await supabase
    .from('shop_settings')
    .select('min_course_minutes')
    .eq('shop_id', shop.id)
    .maybeSingle()

  return NextResponse.json({
    min_course_minutes: settings?.min_course_minutes ?? null,
  })
}

/* =====================
   POST：保存
===================== */
export async function POST(req: Request) {
  const supabase = createClient()
  const { min_course_minutes } = await req.json()

  if (!min_course_minutes || min_course_minutes <= 0) {
    return NextResponse.json(
      { error: 'invalid min_course_minutes' },
      { status: 400 }
    )
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (!user || authError) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id')
    .limit(1)
    .maybeSingle()

  if (!shop || shopError) {
    return NextResponse.json({ error: 'shop not found' }, { status: 400 })
  }

  const { error } = await supabase.from('shop_settings').upsert({
    shop_id: shop.id,
    min_course_minutes,
    updated_at: new Date().toISOString(),
  })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}