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

  // 店舗取得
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
    .select(`
      min_course_minutes,
      reservation_interval_minutes,
      reservation_buffer_minutes
    `)
    .eq('shop_id', shop.id)
    .maybeSingle()

  return NextResponse.json({
    min_course_minutes: settings?.min_course_minutes ?? 60,
    reservation_interval_minutes: settings?.reservation_interval_minutes ?? 30,
    reservation_buffer_minutes: settings?.reservation_buffer_minutes ?? 0,
  })
}

/* =====================
   POST：保存
===================== */
export async function POST(req: Request) {
  const supabase = createClient()

  const body = await req.json()

  const min_course_minutes = Number(body.min_course_minutes)
  const reservation_interval_minutes = Number(body.reservation_interval_minutes)
  const reservation_buffer_minutes = Number(body.reservation_buffer_minutes)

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

  const { error } = await supabase
    .from('shop_settings')
    .upsert(
      {
        shop_id: shop.id,
        min_course_minutes,
        reservation_interval_minutes,
        reservation_buffer_minutes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id' }
    )

  if (error) {
    console.error('[RESERVATION_SETTINGS_SAVE_ERROR]', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}