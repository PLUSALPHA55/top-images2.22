import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import dayjs from '@/lib/dayjs'
import utc from 'dayjs/plugin/utc'
import { generateAvailableSlots } from '@/lib/domain/availabilityEngine'
import { getShortestCourseMinutes } from '@/lib/domain/getShortestCourse'

dayjs.extend(utc)

/* =========================
   Utils
========================= */
function addDaysYmd(dateYmd: string, days: number): string {
  return dayjs(dateYmd).add(days, 'day').format('YYYY-MM-DD')
}

function normalizeToYmd(input: string): string | null {
  const d = dayjs(input)
  if (!d.isValid()) return null
  return d.format('YYYY-MM-DD')
}

function isValidHm(s: string): boolean {
  return /^\d{2}:\d{2}$/.test(s)
}

/* =========================
   Types
========================= */

type ShiftRow = {
  therapist_id: string
  business_date: string
  start_time: string
  end_time: string
  status: 'time' | 'holiday'
}

type ReservationRow = {
  girl_id: string
  start_time: string
  end_time: string
}

/* =========================
   GET
========================= */

export async function GET(
  req: Request,
  { params }: { params: { shop_id: string } }
) {
  try {
    const { searchParams } = new URL(req.url)

    const shopId = params.shop_id
    const staffId = searchParams.get('staff_id')
    const rawDate = searchParams.get('date')

    if (!shopId || !rawDate) return NextResponse.json([])

    const dateParam = normalizeToYmd(rawDate)
    if (!dateParam) return NextResponse.json([])

    const supabase = createClient()

    /* =========================
       1️⃣ 営業時間取得
    ========================= */
const { data: shopProfile } = await supabase
.from('shop_profiles')
.select('business_from, business_to')
.eq('shop_id', shopId)
.single()
const { data: settings } = await supabase
  .from('shop_settings')
  .select('reservation_interval_minutes, reservation_buffer_minutes')
  .eq('shop_id', shopId)
  .maybeSingle()

    if (!shopProfile) return NextResponse.json([])

const intervalMinutes =
  settings?.reservation_interval_minutes ?? 30

const bufferMinutes =
  settings?.reservation_buffer_minutes ?? 0


    const businessFrom = shopProfile.business_from.slice(0, 5)
    const businessTo = shopProfile.business_to.slice(0, 5)

    if (!isValidHm(businessFrom) || !isValidHm(businessTo))
      return NextResponse.json([])

    const crossesMidnight = businessTo <= businessFrom

/* =========================
   営業基準日 補正（深夜帯対応）
========================= */

// 営業終了時刻の時を取得
const businessToHour = Number(businessTo.slice(0, 2))
const businessToMin  = Number(businessTo.slice(3, 5))

// UIで選択された日付を一旦JST基準日にする
let businessBaseJst = dayjs(dateParam).startOf('day')

// 現在JST
const nowJst = dayjs()

if (crossesMidnight) {

  const closeTimeToday = businessBaseJst
    .hour(businessToHour)
    .minute(businessToMin)
    .second(0)

  const isEarlyMorning =
    nowJst.isBefore(closeTimeToday)

  if (isEarlyMorning) {
    businessBaseJst = businessBaseJst.subtract(1, 'day')
  }
}

/* =========================
   window 作成（JST基準 → 最後にUTC変換）
========================= */

// 🔥 営業時間文字列から数値抽出
const fromHour = Number(businessFrom.slice(0, 2))
const fromMin  = Number(businessFrom.slice(3, 5))
const toHour   = Number(businessTo.slice(0, 2))
const toMin    = Number(businessTo.slice(3, 5))

// 🔥 JST基準日を作る（重要）
const baseJst = businessBaseJst

// 営業開始（JST）
let windowStart = baseJst
  .hour(fromHour)
  .minute(fromMin)
  .second(0)
  .millisecond(0)

// 営業終了（JST）
let windowEnd = baseJst
  .hour(toHour)
  .minute(toMin)
  .second(0)
  .millisecond(0)

// 🔥 日跨ぎ営業対応
if (
  toHour < fromHour ||
  (toHour === fromHour && toMin < fromMin)
) {
  windowEnd = windowEnd.add(1, 'day')
}

// 🔥 最後にUTCへ
const windowStartIso = windowStart.utc().toISOString()
const windowEndIso   = windowEnd.utc().toISOString()

console.log('WINDOW_DEBUG', {
  start: windowStartIso,
  end: windowEndIso,
})

    /* =========================
       2️⃣ 最短コース取得
    ========================= */

    const shortestCourseMinutes =
      await getShortestCourseMinutes(supabase, shopId)

    if (!shortestCourseMinutes || shortestCourseMinutes <= 0)
      return NextResponse.json([])

    /* =========================
       3️⃣ シフト取得
    ========================= */

const nextDate = addDaysYmd(dateParam, 1)

let shiftQuery = supabase
  .from('shifts')
  .select('therapist_id, business_date, start_time, end_time, status')
  .eq('shop_id', shopId)
  .eq('status', 'time')
  .in('business_date', [dateParam, nextDate])


if (staffId) {
  shiftQuery = shiftQuery.eq('therapist_id', staffId)
}

const { data: shifts } = await shiftQuery
const shiftRows = (shifts ?? []) as ShiftRow[]

    /* =========================
       4️⃣ 予約取得
    ========================= */

    let resvQuery = supabase
      .from('reservations')
      .select('girl_id,start_time,end_time')
      .eq('shop_id', shopId)
      .in('status', ['pending', 'confirmed'])
      .lt('start_time', windowEndIso)
      .gt('end_time', windowStartIso)

    if (staffId) resvQuery = resvQuery.eq('girl_id', staffId)

    const { data: reservations } = await resvQuery
    const resvRows = (reservations ?? []) as ReservationRow[]

     const reservationMap = new Map<string, ReservationRow[]>()

for (const r of resvRows) {
  if (!reservationMap.has(r.girl_id)) {
    reservationMap.set(r.girl_id, [])
  }
  reservationMap.get(r.girl_id)!.push(r)
}
    /* =========================
       5️⃣ スロット生成
    ========================= */

    const result: string[] = []

for (const shift of shiftRows) {
let sStart = dayjs.utc(shift.start_time)
let sEnd = dayjs.utc(shift.end_time)

if (sEnd.isBefore(sStart)) {
  sEnd = sEnd.add(1, 'day')
}

const clippedStart = sStart.isBefore(windowStart)
  ? windowStart
  : sStart

const clippedEnd = sEnd.isAfter(windowEnd)
  ? windowEnd
  : sEnd

if (clippedEnd.valueOf() <= clippedStart.valueOf()) continue

const girlReservations =
  reservationMap.get(shift.therapist_id) ?? []

const blocks =
  girlReservations.map((r) => ({
    start: dayjs.utc(r.start_time).toDate(),
    end: dayjs.utc(r.end_time)
      .add(bufferMinutes, 'minute')
      .toDate(),
  }))

console.log('ENGINE_INPUT', {
  shiftStart: clippedStart.toISOString(),
  shiftEnd: clippedEnd.toISOString(),
  shortestCourseMinutes,
  blocks,
})

const slots = generateAvailableSlots({
  shift: {
    start: clippedStart.toDate(),
    end: clippedEnd.toDate(),
  },
  blocks,
  intervalMinutes: intervalMinutes,
  shortestCourseMinutes,
})

const now = Date.now()

for (const slot of slots) {

  const t = slot.getTime()

  if (t < now) continue

  result.push(dayjs(t).format('HH:mm'))
}
    }

const unique = [...new Set(result)]

unique.sort((a, b) => a.localeCompare(b))

return NextResponse.json(unique)

  } catch (e) {
    console.error('[AVAILABLE_TIMES_ERROR]', e)
    return NextResponse.json([])
  }
}