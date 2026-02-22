// app/api/admin/instant/route.ts

import { NextResponse } from 'next/server'
import dayjs from '@/lib/dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import { createClient } from '@/lib/supabase/server'
import {
  computeInstantStatus,
  getInstantSortKey,
} from '@/lib/domain/instantHimeEngine'
import { getShortestCourseMinutes } from '@/lib/domain/getShortestCourse'

dayjs.extend(utc)
dayjs.extend(timezone)

type ShiftRow = {
  therapist_id: string
  business_date: string // YYYY-MM-DD
  start_time: string | null
  end_time: string | null
}

type GirlRow = {
  id: string
  name: string
  is_active: boolean
  instant_comment: string | null
}

type ReservationRow = {
  girl_id: string
  start_time: string
  end_time: string
  status: string
}

type GirlImageRow = {
  girl_id: string
  image_url: string
  sort_order: number | null
}

type AdminInstantItem = {
  girl_id: string
  name: string
  image_url: string | null
  shift_start: string
  shift_end: string
  instant_comment: string | null
  instant_status: 'available' | 'next' | 'closed'
  next_time: string | null
}

function computeBusinessDateYmd(params: {
  nowJst: dayjs.Dayjs
  businessEndHour: number
}): string {
  const { nowJst, businessEndHour } = params
  // 深夜営業（例: ～26:00）で、今が 0:00〜(end-24) の範囲なら「前日営業」
  if (businessEndHour >= 24 && nowJst.hour() < businessEndHour - 24) {
    return nowJst.subtract(1, 'day').format('YYYY-MM-DD')
  }
  return nowJst.format('YYYY-MM-DD')
}

function businessWindowUtcIso(params: {
  businessDateYmd: string
  businessStartHour: number
  businessEndHour: number
}): { businessStartIso: string; businessEndIso: string } {
  const { businessDateYmd, businessStartHour, businessEndHour } = params

  // business_date の 00:00 を JST として組む
  const baseJst = dayjs.tz(`${businessDateYmd}T00:00:00`, 'Asia/Tokyo')

  const startJst = baseJst
    .hour(businessStartHour)
    .minute(0)
    .second(0)
    .millisecond(0)

  const endJst =
    businessEndHour >= 24
      ? baseJst
          .add(1, 'day')
          .hour(businessEndHour - 24)
          .minute(0)
          .second(0)
          .millisecond(0)
      : baseJst
          .hour(businessEndHour)
          .minute(0)
          .second(0)
          .millisecond(0)

  // DB比較用はUTC ISOにする
  return {
    businessStartIso: startJst.utc().toISOString(),
    businessEndIso: endJst.utc().toISOString(),
  }
}

export async function GET() {
  const supabase = createClient()

  try {
    /* ===============================
       0) 認証
    =============================== */
    const { data: auth } = await supabase.auth.getUser()
    if (!auth?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
    }

    /* ===============================
       1) shop取得
    =============================== */
    const { data: shop, error: shopErr } = await supabase
      .from('shops')
      .select('id, business_start, business_end')
      .limit(1)
      .maybeSingle()

    if (shopErr || !shop?.id) {
      console.error('[ADMIN_INSTANT_SHOP_FETCH_ERROR]', shopErr)
      return NextResponse.json([], { status: 500 })
    }

    const businessStartHour = shop.business_start ?? 0
    const businessEndHour = shop.business_end ?? 24

    // ✅ JSTで「今」を作る（UTC startOf('day') は絶対NG）
    const nowJst = dayjs().tz('Asia/Tokyo')
    const now = nowJst.toDate()

    // ✅ 今日の営業日（business_date）
    const businessDateYmd = computeBusinessDateYmd({
      nowJst,
      businessEndHour,
    })

    // ✅ 今日営業日の営業枠（UTC ISO）
    const { businessStartIso, businessEndIso } = businessWindowUtcIso({
      businessDateYmd,
      businessStartHour,
      businessEndHour,
    })

    /* ===============================
       2) 最短コース
    =============================== */
    const shortestCourseMinutes = await getShortestCourseMinutes(
      supabase,
      shop.id
    )

    /* ===============================
       3) シフト取得（最重要）
       ✅ business_date で “今日の営業日” のみに絞る
       ✅ 1日1人1レコードなので集約不要
    =============================== */
    const { data: shiftsRaw, error: shiftErr } = await supabase
      .from('shifts')
      .select('therapist_id, business_date, start_time, end_time')
      .eq('shop_id', shop.id)
      .eq('business_date', businessDateYmd)

    if (shiftErr) {
      console.error('[ADMIN_INSTANT_SHIFT_FETCH_ERROR]', shiftErr)
      return NextResponse.json([], { status: 500 })
    }

    const shifts: ShiftRow[] = Array.isArray(shiftsRaw)
      ? (shiftsRaw as ShiftRow[])
      : []

    // 今日の営業日のシフトが無いなら空
    if (!shifts.length) return NextResponse.json([])

    const girlIds = Array.from(
      new Set(
        shifts
          .map((s) => s.therapist_id)
          .filter((v): v is string => typeof v === 'string' && v.length > 0)
      )
    )
    if (!girlIds.length) return NextResponse.json([])

    /* ===============================
       3-2) girls取得
    =============================== */
    const { data: girlsRaw, error: girlsErr } = await supabase
      .from('girls')
      .select('id, name, is_active, instant_comment')
      .in('id', girlIds)

    if (girlsErr) {
      console.error('[ADMIN_INSTANT_GIRLS_FETCH_ERROR]', girlsErr)
      return NextResponse.json([], { status: 500 })
    }

    const girls: GirlRow[] = Array.isArray(girlsRaw)
      ? (girlsRaw as GirlRow[])
      : []

    /* ===============================
       4) 予約取得（営業枠で絞る）
    =============================== */
    const { data: reservationRaw, error: resvErr } = await supabase
      .from('reservations')
      .select('girl_id, start_time, end_time, status')
      .in('girl_id', girlIds)
      .neq('status', 'canceled')
      .lt('start_time', businessEndIso)
      .gt('end_time', businessStartIso)

    if (resvErr) {
      console.error('[ADMIN_INSTANT_RESERVATIONS_FETCH_ERROR]', resvErr)
      return NextResponse.json([], { status: 500 })
    }

    const reservations: ReservationRow[] = Array.isArray(reservationRaw)
      ? (reservationRaw as ReservationRow[])
      : []

    /* ===============================
       5) 画像取得
    =============================== */
    const { data: imagesRaw, error: imgErr } = await supabase
      .from('girl_images')
      .select('girl_id, image_url, sort_order')
      .in('girl_id', girlIds)
      .order('sort_order', { ascending: true })

    if (imgErr) {
      console.error('[ADMIN_INSTANT_IMAGES_FETCH_ERROR]', imgErr)
      return NextResponse.json([], { status: 500 })
    }

    const images: GirlImageRow[] = Array.isArray(imagesRaw)
      ? (imagesRaw as GirlImageRow[])
      : []

    const firstImageMap = new Map<string, string>()
    for (const img of images) {
      if (!img?.girl_id || !img.image_url) continue
      if (!firstImageMap.has(img.girl_id)) {
        firstImageMap.set(img.girl_id, img.image_url)
      }
    }

    /* ===============================
       6) シフトMap（上書き事故を防ぐ）
       ✅ business_dateで絞ってるので「そのまま1件」が正
       ✅ start_time/end_time は tz付きで入ってるので dayjs(そのまま) でOK
    =============================== */
    const shiftMap = new Map<string, { start: Date; end: Date }>()
    for (const s of shifts) {
      if (!s?.therapist_id) continue
      if (!s.start_time || !s.end_time) continue

      const startD = dayjs(s.start_time)
      const endD = dayjs(s.end_time)
      if (!startD.isValid() || !endD.isValid()) continue

      shiftMap.set(s.therapist_id, {
        start: startD.toDate(),
        end: endD.toDate(),
      })
    }

    /* ===============================
       7) 判定
    =============================== */
    const computed = girlIds
      .map((id) => {
        const shift = shiftMap.get(id)
        if (!shift) return null

        const girl = girls.find((g) => g.id === id)
        if (!girl || !girl.is_active) return null

        const blocks = reservations
          .filter((r) => r.girl_id === id)
          .map((r) => {
            const sD = dayjs(r.start_time)
            const eD = dayjs(r.end_time)
            if (!sD.isValid() || !eD.isValid()) return null
            return { start: sD.toDate(), end: eD.toDate() }
          })
          .filter((b): b is NonNullable<typeof b> => b !== null)

        const status = computeInstantStatus({
          now,
          shift,
          blocks,
          shortestCourseMinutes,
        })

        const sortKey = getInstantSortKey({
          status: status.status,
          shiftStart: shift.start,
          nextStart: status.nextStart,
        })

        return {
          girl_id: id,
          name: girl.name,
          image_url: firstImageMap.get(id) ?? null,

          // ✅ 文字列はJST表示で確定（UI側で再解釈しない）
          shift_start: dayjs(shift.start).tz('Asia/Tokyo').format('HH:mm'),
          shift_end: dayjs(shift.end).tz('Asia/Tokyo').format('HH:mm'),

          instant_comment: girl.instant_comment ?? null,
          instant_status: status.status,
          next_time: status.nextStart
            ? dayjs(status.nextStart).tz('Asia/Tokyo').format('HH:mm')
            : null,

          _sort_group: sortKey.group,
          _sort_time: sortKey.time,
        }
      })
      .filter((v): v is NonNullable<typeof v> => v !== null)
      .sort((a, b) => {
        if (a._sort_group !== b._sort_group) return a._sort_group - b._sort_group
        return a._sort_time - b._sort_time
      })

    const result: AdminInstantItem[] = computed.map(
      ({ _sort_group, _sort_time, ...rest }) => rest
    )

    return NextResponse.json(result)
  } catch (e) {
    console.error('[ADMIN_INSTANT_FATAL]', e)
    return NextResponse.json([], { status: 500 })
  }
}