import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getAdminShopId } from '@/lib/admin/getShopId'

type EditShift =
  | { type: 'time'; start: string; end: string; memo?: string }
  | { type: 'holiday'; memo?: string }

type SaveRequest = {
  girlId: string
  dateYmd: string
  editedShifts: EditShift[]
}

/* =========================
   JST → UTC
========================= */
function toUtcIso(dateYmd: string, hhmm: string) {
  return new Date(`${dateYmd}T${hhmm}:00+09:00`).toISOString()
}

/* =========================
   夜跨ぎ
========================= */
function resolveEndDate(dateYmd: string, start: string, end: string) {
  if (end < start) {
    const d = new Date(`${dateYmd}T00:00:00+09:00`)
    d.setDate(d.getDate() + 1)
    return d.toISOString().slice(0, 10)
  }
  return dateYmd
}

/* =========================
   business_date 正規化
========================= */
function resolveBusinessDate(
  dateYmd: string,
  startHm: string,
  businessFrom: string,
  businessTo: string
) {
  // 深夜営業判定
  if (businessTo < businessFrom) {
    // 例：18:00〜03:00
    if (startHm < businessTo) {
      const d = new Date(`${dateYmd}T00:00:00+09:00`)
      d.setDate(d.getDate() - 1)
      return d.toISOString().slice(0, 10)
    }
  }
  return dateYmd
}

export async function POST(req: Request) {
  const cookieStore = cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          return cookieStore.get(name)?.value
        },
      },
    }
  )

  const shopId = await getAdminShopId()

  const body = (await req.json()) as SaveRequest
  const { girlId, dateYmd, editedShifts } = body

  if (!girlId || !dateYmd) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  /* 営業時間取得 */
  const { data: shopProfile } = await supabase
    .from('shop_profiles')
    .select('business_from, business_to')
    .eq('shop_id', shopId)
    .single()

  const businessFrom = shopProfile?.business_from ?? '10:00'
  const businessTo = shopProfile?.business_to ?? '04:00'

  const s = editedShifts?.[0]

  if (!s) {
    await supabase
      .from('shifts')
      .delete()
      .eq('shop_id', shopId)
      .eq('therapist_id', girlId)
      .eq('business_date', dateYmd)

    return NextResponse.json({ ok: true })
  }

  const memo =
    typeof s.memo === 'string' && s.memo.trim() !== ''
      ? s.memo.trim()
      : null

  if (s.type === 'holiday') {
    await supabase.from('shifts').upsert(
      {
        shop_id: shopId,
        therapist_id: girlId,
        business_date: dateYmd,
        date: dateYmd,
        status: 'holiday',
        start_time: null,
        end_time: null,
        memo,
      },
      { onConflict: 'shop_id,therapist_id,business_date' }
    )

    return NextResponse.json({ ok: true })
  }

  const endDate = resolveEndDate(dateYmd, s.start, s.end)

  const normalizedBusinessDate = resolveBusinessDate(
    dateYmd,
    s.start,
    businessFrom,
    businessTo
  )

  await supabase.from('shifts').upsert(
    {
      shop_id: shopId,
      therapist_id: girlId,
      business_date: normalizedBusinessDate,
      date: dateYmd,
      status: 'time',
      start_time: toUtcIso(dateYmd, s.start),
      end_time: toUtcIso(endDate, s.end),
      memo,
    },
    { onConflict: 'shop_id,therapist_id,business_date' }
  )

  return NextResponse.json({ ok: true })
}