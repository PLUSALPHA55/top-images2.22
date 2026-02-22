import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAdminShopId } from '@/lib/admin/getShopId'
import dayjs from '@/lib/dayjs'

/* =========================================
   helpers
========================================= */

function isValidYmd(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s)
}

function isValidHm(s: string): boolean {
  return /^\d{2}:\d{2}$/.test(s)
}

function parseDateJst(dateStr: string): dayjs.Dayjs | null {
  if (!isValidYmd(dateStr)) return null
  const d = dayjs(`${dateStr}T00:00:00+09:00`)
  return d.isValid() ? d.startOf('day') : null
}

function formatYmdJst(d: dayjs.Dayjs): string {
  return d.format('YYYY-MM-DD')
}

type ShiftStatus = 'time' | 'holiday'

type SaveBody =
  | {
      therapist_id: string
      date: string
      status: 'holiday'
      start_at?: null
      end_at?: null
      memo?: string | null
    }
  | {
      therapist_id: string
      date: string
      status: 'time'
      start_at: string
      end_at: string
      memo?: string | null
    }

function buildJstDateTime(dateYmd: string, hm: string): Date {
  return new Date(`${dateYmd}T${hm}:00+09:00`)
}

function resolveEndDateYmd(params: {
  dateYmd: string
  startHm: string
  endHm: string
}): string {
  const { dateYmd, startHm, endHm } = params
  const base = parseDateJst(dateYmd)
  if (!base) return dateYmd

  if (endHm < startHm) {
    return formatYmdJst(base.add(1, 'day'))
  }
  return dateYmd
}

/* =========================================
   GET
========================================= */

export async function GET(req: Request) {
  const supabase = createClient()
  const shopId = await getAdminShopId()

  const { searchParams } = new URL(req.url)
  const weekStartStr = searchParams.get('week_start')

  if (!weekStartStr || !isValidYmd(weekStartStr)) {
    return NextResponse.json({ error: 'week_start invalid' }, { status: 400 })
  }

  const weekStart = parseDateJst(weekStartStr)
  if (!weekStart) {
    return NextResponse.json({ error: 'invalid week_start' }, { status: 400 })
  }

  const weekEndExclusive = weekStart.add(7, 'day')
  const weekEndStr = formatYmdJst(weekEndExclusive)

  /* shop profile */
  const { data: shopProfile, error: shopErr } = await supabase
    .from('shop_profiles')
    .select('business_from, business_to')
    .eq('shop_id', shopId)
    .single()

  if (shopErr) {
    return NextResponse.json({ error: 'shop_profile_failed' }, { status: 500 })
  }

  /* girls */
  const { data: girls, error: girlsErr } = await supabase
    .from('girls')
    .select('id, name, avatar_url')
    .eq('shop_id', shopId)
    .eq('is_active', true)
    .order('sort_order')

  if (girlsErr || !girls) {
    return NextResponse.json({ error: 'girls_fetch_failed' }, { status: 500 })
  }

  /* shifts - business_date基準 */
  const { data: shifts, error: shiftsErr } = await supabase
    .from('shifts')
    .select(`
      id,
      therapist_id,
      business_date,
      status,
      start_time,
      end_time,
      memo
    `)
    .eq('shop_id', shopId)
    .gte('business_date', weekStartStr)
    .lt('business_date', weekEndStr)

  if (shiftsErr) {
    return NextResponse.json({ error: 'shifts_fetch_failed' }, { status: 500 })
  }

  const grouped = girls.map((g) => ({
    id: g.id,
    name: g.name,
    avatar_url: g.avatar_url,
    shifts: (shifts ?? [])
      .filter((s) => s.therapist_id === g.id)
      .map((s) => ({
        id: s.id,
        date: s.business_date,
        status: s.status as ShiftStatus,
        start_at: s.start_time,
        end_at: s.end_time,
        memo: s.memo ?? null,
      })),
  }))

  return NextResponse.json({
    shopId,
    weekStart: weekStartStr,
    weekEnd: weekEndStr,
    businessFrom: shopProfile?.business_from ?? '10:00',
    businessTo: shopProfile?.business_to ?? '04:00',
    girls: grouped,
  })
}

/* =========================================
   POST
========================================= */

export async function POST(req: Request) {
  const supabase = createClient()
  const shopId = await getAdminShopId()

  const body = (await req.json()) as Partial<SaveBody>

  const therapistId = body.therapist_id
  const dateYmd = body.date
  const status = body.status
  const memo = typeof body.memo === 'string' ? body.memo : null

  if (!therapistId || !dateYmd || !isValidYmd(dateYmd)) {
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 })
  }

  if (status !== 'time' && status !== 'holiday') {
    return NextResponse.json({ error: 'status invalid' }, { status: 400 })
  }

  
if (!dateYmd || !isValidYmd(dateYmd)) {
  console.error('INVALID DATE BODY:', body)
  return NextResponse.json({ error: 'date invalid' }, { status: 400 })
}
  /* 既存取得 - business_date基準 */
  const { data: existing, error: existErr } = await supabase
    .from('shifts')
    .select('id')
    .eq('shop_id', shopId)
    .eq('therapist_id', therapistId)
    .eq('business_date', dateYmd)
    .maybeSingle()

  if (existErr) {
    return NextResponse.json({ error: 'shift_lookup_failed' }, { status: 500 })
  }

  if (status === 'holiday') {
    const payload = {
      shop_id: shopId,
      therapist_id: therapistId,
      business_date: dateYmd,
      date: dateYmd,
      status: 'holiday' as const,
      start_time: null,
      end_time: null,
      memo,
    }

    if (existing?.id) {
      await supabase.from('shifts').update(payload).eq('id', existing.id)
    } else {
      await supabase.from('shifts').insert(payload)
    }

    return NextResponse.json({ ok: true })
  }

  const startHm = (body as any).start_at
  const endHm = (body as any).end_at

  if (!startHm || !endHm || !isValidHm(startHm) || !isValidHm(endHm)) {
    return NextResponse.json({ error: 'time_invalid' }, { status: 400 })
  }

  if (startHm === endHm) {
    return NextResponse.json({ error: 'start_end_same' }, { status: 400 })
  }

  const endDateYmd = resolveEndDateYmd({
    dateYmd,
    startHm,
    endHm,
  })

  const startTs = buildJstDateTime(dateYmd, startHm)
  const endTs = buildJstDateTime(endDateYmd, endHm)

  if (!(endTs.getTime() > startTs.getTime())) {
    return NextResponse.json({ error: 'start_end_invalid' }, { status: 400 })
  }

  const payload = {
    shop_id: shopId,
    therapist_id: therapistId,
    business_date: dateYmd,
    date: dateYmd,
    status: 'time' as const,
    start_time: startTs,
    end_time: endTs,
    memo,
  }

  if (existing?.id) {
    await supabase.from('shifts').update(payload).eq('id', existing.id)
  } else {
    await supabase.from('shifts').insert(payload)
  }

  return NextResponse.json({ ok: true })
}