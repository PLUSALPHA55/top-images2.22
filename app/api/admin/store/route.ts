import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   定数
========================= */

const CARD_BRANDS = [
  'Visa',
  'Mastercard',
  'American Express',
  'JCB',
  'Diners Club',
] as const

const QR_BRANDS = ['PayPay', '楽天ペイ', 'メルペイ', 'au PAY'] as const

type CardBrand = (typeof CARD_BRANDS)[number]
type QrBrand = (typeof QR_BRANDS)[number]

/* =========================
   Utility
========================= */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

function toNullableString(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s.length ? s : null
}

function toBool(v: unknown): boolean {
  return v === true || v === 'true' || v === 1 || v === '1'
}

function toNumberOr0(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim().length) {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return 0
}

function uniq<T>(arr: T[]): T[] {
  return Array.from(new Set(arr))
}

function pickEnumArray<T extends readonly string[]>(
  v: unknown,
  allowed: T
): T[number][] {
  if (!Array.isArray(v)) return []
  const set = new Set(allowed)
  const filtered: string[] = []
  for (const item of v) {
    if (typeof item === 'string' && set.has(item)) filtered.push(item)
  }
  return uniq(filtered) as T[number][]
}

function pickStringArrayMax3(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const item of v) {
    if (typeof item === 'string' && item.trim().length) out.push(item)
    if (out.length >= 3) break
  }
  return out
}

function normalizeTime(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  if (!s) return null

  const match = s.match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/)
  if (!match) return null

  return `${match[1]}:${match[2]}`
}

/* =========================================
   GET: 店舗情報取得
========================================= */

export async function GET() {
  const supabase = createClient()

  const { data: auth, error: authError } = await supabase.auth.getUser()
  if (authError || !auth?.user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id')
    .single()

  if (shopError || !shop) {
    return NextResponse.json({ error: 'SHOP_NOT_FOUND' }, { status: 404 })
  }

  console.log('[STORE_GET] shop.id =', shop.id)

  const { data: profile, error } = await supabase
    .from('shop_profiles')
    .select('*')
    .eq('shop_id', shop.id)
    .maybeSingle()

  if (error) {
    console.error('[STORE_GET_FAILED]', error)
    return NextResponse.json({ error: 'FETCH_FAILED' }, { status: 500 })
  }

  console.log('[STORE_GET] profile =', profile)

  return NextResponse.json(profile ?? {
    shop_id: shop.id,
    payment_cash: false,
    payment_card: false,
    payment_qr: false,
    card_fee_percent: 0,
    card_brands: [],
    qr_brands: [],
    cover_urls: [],
    cover_urls_md: [],
    cover_urls_sm: [],
    icon_url: null,
    icon_url_md: null,
    icon_url_sm: null,
  })
}

/* =========================================
   POST: 店舗情報保存
========================================= */

export async function POST(req: Request) {
  const supabase = createClient()

  const { data: auth, error: authError } = await supabase.auth.getUser()
  if (authError || !auth?.user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  const bodyRaw: unknown = await req.json().catch(() => null)
  if (!isRecord(bodyRaw)) {
    return NextResponse.json({ error: 'BAD_REQUEST' }, { status: 400 })
  }

  const body = bodyRaw as Record<string, unknown>

  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id')
    .single()

  if (shopError || !shop) {
    return NextResponse.json({ error: 'SHOP_NOT_FOUND' }, { status: 404 })
  }

  console.log('[STORE_POST] shop.id =', shop.id)

  const payment_card = toBool(body.payment_card)
  const payment_qr = toBool(body.payment_qr)

  const card_fee_raw = toNumberOr0(body.card_fee_percent)
  const card_fee_percent = Math.max(0, Math.min(99, Math.floor(card_fee_raw)))

  const card_brands: CardBrand[] = payment_card
    ? pickEnumArray(body.card_brands, CARD_BRANDS)
    : []

  const qr_brands: QrBrand[] = payment_qr
    ? pickEnumArray(body.qr_brands, QR_BRANDS)
    : []

  const payload = {
    shop_id: shop.id,

    name: toNullableString(body.name),
    area: toNullableString(body.area),
    shop_type: toNullableString(body.shop_type),
    address: toNullableString(body.address),

    phone: toNullableString(body.phone),
    email: toNullableString(body.email),
    line_contact: toNullableString(body.line_contact),

    icon_url: toNullableString(body.icon_url),
    icon_url_md: toNullableString(body.icon_url_md),
    icon_url_sm: toNullableString(body.icon_url_sm),

    cover_urls: pickStringArrayMax3(body.cover_urls),
    cover_urls_md: pickStringArrayMax3(body.cover_urls_md),
    cover_urls_sm: pickStringArrayMax3(body.cover_urls_sm),

    catch_copy: toNullableString(body.catch_copy),
    description: toNullableString(body.description),

    business_from: normalizeTime(body.business_from),
    business_to: normalizeTime(body.business_to),
    reception_from: normalizeTime(body.reception_from),
    reception_to: normalizeTime(body.reception_to),

    regular_holiday: toNullableString(body.regular_holiday),

    payment_cash: toBool(body.payment_cash),
    payment_card,
    card_fee_percent,
    payment_qr,

    card_brands,
    qr_brands,

    sns_x: toNullableString(body.sns_x),
    sns_instagram: toNullableString(body.sns_instagram),
    sns_line_id: toNullableString(body.sns_line_id),
    sns_bluesky: toNullableString(body.sns_bluesky),
    sns_facebook: toNullableString(body.sns_facebook),

    updated_at: new Date().toISOString(),
  }

  console.log('[STORE_POST] payload times =', {
    business_from: payload.business_from,
    business_to: payload.business_to,
    reception_from: payload.reception_from,
    reception_to: payload.reception_to,
  })

  const { error } = await supabase
    .from('shop_profiles')
    .upsert(payload, { onConflict: 'shop_id' })

  if (error) {
    console.error('[STORE_SAVE_FAILED]', error)
    return NextResponse.json({ error: 'SAVE_FAILED' }, { status: 500 })
  }

  console.log('[STORE_POST] UPSERT OK')

  return NextResponse.json({ success: true })
}
