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

  // 夜跨ぎ（例: 22:00 -> 02:00）は翌日扱い
  if (endHm < startHm) {
    return formatYmdJst(base.add(1, 'day'))
  }
  return dateYmd
}

/* =========================================
   GET
   週間表示は「business_date（営業日）」基準で取得する
   ※start_time基準に変えるとUIの営業日タブとズレて壊れやすい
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

  /* shop profile（未作成でも落とさない） */
  const { data: shopProfile, error: shopErr } = await supabase
    .from('shop_profiles')
    .select('business_from, business_to')
    .eq('shop_id', shopId)
    .maybeSingle()

  if (shopErr) {
    console.error('[ADMIN_SHIFTS_WEEK shop_profiles]', shopErr)
    // 500にせず既定値で続行（壊さない）
  }

  /* girls */
  const { data: girls, error: girlsErr } = await supabase
    .from('girls')
    .select('id, name, avatar_url')
    .eq('shop_id', shopId)
    .eq('is_active', true)
    .order('sort_order')

  if (girlsErr || !girls) {
    console.error('[ADMIN_SHIFTS_WEEK girls]', girlsErr)
    return NextResponse.json({ error: 'girls_fetch_failed' }, { status: 500 })
  }


  /* shifts - business_date基準 */
  const { data: shifts, error: shiftsErr } = await supabase
    .from('shifts')
    .select(
      `
      id,
      therapist_id,
      business_date,
      status,
      start_time,
      end_time,
      memo
    `
    )
    .eq('shop_id', shopId)
    .gte('business_date', weekStartStr)
    .lt('business_date', weekEndStr)

console.log('shopId', shopId)
console.log('weekStart', weekStart)

  if (shiftsErr) {
    console.error('[ADMIN_SHIFTS_WEEK shifts]', shiftsErr)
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
        date: s.business_date, // ✅ 週間表示のタブ基準（営業日）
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
   business_date は「管理画面で指定した dateYmd」をそのまま保存（店舗の営業時間ルールで統一済み前提）
========================================= */

export async function POST(req: Request) {
  const supabase = createClient()
  const shopId = await getAdminShopId()

  let body: Partial<SaveBody>
  try {
    body = (await req.json()) as Partial<SaveBody>
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const therapistId = body.therapist_id
  const dateYmd = body.date
  const status = body.status
  const memo = typeof body.memo === 'string' ? body.memo : null

  if (!therapistId || !dateYmd || !isValidYmd(dateYmd)) {
    console.error('[ADMIN_SHIFTS_WEEK POST invalid_input]', body)
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 })
  }

  if (status !== 'time' && status !== 'holiday') {
    return NextResponse.json({ error: 'status invalid' }, { status: 400 })
  }

  /* 既存取得 - business_date基準（ここは絶対に揺らさない） */
  const { data: existing, error: existErr } = await supabase
    .from('shifts')
    .select('id')
    .eq('shop_id', shopId)
    .eq('therapist_id', therapistId)
    .eq('business_date', dateYmd)
    .maybeSingle()

  if (existErr) {
    console.error('[ADMIN_SHIFTS_WEEK POST lookup_failed]', existErr)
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

    const { error } = existing?.id
      ? await supabase.from('shifts').update(payload).eq('id', existing.id)
      : await supabase.from('shifts').insert(payload)

    if (error) {
      console.error('[ADMIN_SHIFTS_WEEK POST holiday_save_failed]', error)
      return NextResponse.json({ error: 'save_failed' }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  }

  // time
  const startHm = (body as any).start_at as string | undefined
  const endHm = (body as any).end_at as string | undefined

  if (!startHm || !endHm || !isValidHm(startHm) || !isValidHm(endHm)) {
    return NextResponse.json({ error: 'time_invalid' }, { status: 400 })
  }

  if (startHm === endHm) {
    return NextResponse.json({ error: 'start_end_same' }, { status: 400 })
  }

  const endDateYmd = resolveEndDateYmd({ dateYmd, startHm, endHm })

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

  const { error } = existing?.id
    ? await supabase.from('shifts').update(payload).eq('id', existing.id)
    : await supabase.from('shifts').insert(payload)

  if (error) {
    console.error('[ADMIN_SHIFTS_WEEK POST time_save_failed]', error)
    return NextResponse.json({ error: 'save_failed' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}