import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getAdminShopId } from '@/lib/admin/getShopId'

type EditShift =
  | {
      type: 'time'
      start: string
      end: string
      memo?: string
    }
  | {
      type: 'holiday'
      memo?: string
    }

type SaveRequest = {
  girlId: string
  dateYmd: string
  editedShifts: EditShift[]
}

/* =========================
   JST → UTC ISO
========================= */
function toUtcIso(dateYmd: string, hhmm: string): string {
  const d = new Date(`${dateYmd}T${hhmm}:00+09:00`)
  return d.toISOString()
}

/* =========================
   夜跨ぎ対応
========================= */
function resolveEndDate(dateYmd: string, start: string, end: string) {
  if (end < start) {
    const base = new Date(`${dateYmd}T00:00:00+09:00`)
    base.setDate(base.getDate() + 1)
    return base.toISOString().slice(0, 10)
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

  let body: SaveRequest
  try {
    body = (await req.json()) as SaveRequest
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 })
  }

  const { girlId, dateYmd, editedShifts } = body

  if (!girlId || !dateYmd) {
    return NextResponse.json({ ok: false, error: 'invalid_params' }, { status: 400 })
  }

  const s = editedShifts?.[0]

  /* =========================
     未設定 → DELETE
  ========================= */
  if (!s) {
    const { error } = await supabase
      .from('shifts')
      .delete()
      .eq('shop_id', shopId)
      .eq('therapist_id', girlId)
      .eq('business_date', dateYmd) // ← 修正

    if (error) {
      console.error('[shifts/save delete]', error)
      return NextResponse.json({ ok: false, error: 'delete_failed' }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  }

  const memo =
    typeof s.memo === 'string' && s.memo.trim() !== ''
      ? s.memo.trim()
      : null

  let payload: any

  if (s.type === 'holiday') {
    payload = {
      shop_id: shopId,
      therapist_id: girlId,
      business_date: dateYmd,   // ✅ 追加
      date: dateYmd,
      status: 'holiday',
      start_time: null,
      end_time: null,
      memo,
    }
  } else {
    const endDate = resolveEndDate(dateYmd, s.start, s.end)

    payload = {
      shop_id: shopId,
      therapist_id: girlId,
      business_date: dateYmd,   // ✅ 追加
      date: dateYmd,
      status: 'time',
      start_time: toUtcIso(dateYmd, s.start),
      end_time: toUtcIso(endDate, s.end),
      memo,
    }
  }

  const { error } = await supabase.from('shifts').upsert(payload, {
    onConflict: 'shop_id,therapist_id,business_date', // ✅ 修正
  })

  if (error) {
    console.error('[shifts/save upsert]', error)
    return NextResponse.json({ ok: false, error: 'upsert_failed' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}