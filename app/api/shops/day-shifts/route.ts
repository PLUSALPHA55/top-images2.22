// app/api/shops/day-shifts/route.ts

import { NextResponse } from 'next/server'
import dayjs from '@/lib/dayjs'
import { createClient } from '@/lib/supabase/server'
import { computeInstantStatus } from '@/lib/domain/instantHimeEngine'
import { getShortestCourseMinutes } from '@/lib/domain/getShortestCourse'

type InstantStatus = 'available' | 'next' | 'closed'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const shopId = searchParams.get('shop_id')
    const date = searchParams.get('date')

    if (!shopId || !date) {
      return NextResponse.json({ date, girls: [] })
    }

    const supabase = createClient()

    const now = dayjs.utc().toDate()
    const today = dayjs().format('YYYY-MM-DD')
    const isToday = date === today

    /* ===============================
       1) 最短コース取得
    =============================== */
    const shortestCourseMinutes =
      await getShortestCourseMinutes(supabase, shopId)

    /* ===============================
       2) シフト取得
    =============================== */
    const { data: shiftsRaw } = await supabase
      .from('shifts')
      .select('therapist_id, start_time, end_time')
      .eq('shop_id', shopId)
      .eq('business_date', date)
      .eq('status', 'time')

    if (!shiftsRaw || shiftsRaw.length === 0) {
      return NextResponse.json({ date, girls: [] })
    }

    const girlIds = shiftsRaw.map(s => s.therapist_id)

    /* ===============================
       3) 予約取得
    =============================== */
   const shiftStartMin = dayjs.utc(
  Math.min(...shiftsRaw.map(s => dayjs.utc(s.start_time).valueOf()))
).startOf('day').toISOString()

const shiftEndMax = dayjs.utc(
  Math.max(...shiftsRaw.map(s => dayjs.utc(s.end_time).valueOf()))
).add(1, 'day').toISOString()

    const { data: reservationsRaw } = await supabase
      .from('reservations')
      .select('girl_id, start_time, end_time, status')
      .in('girl_id', girlIds)
      .eq('shop_id', shopId)
      .neq('status', 'canceled')
      .lt('start_time', shiftEndMax)
      .gt('end_time', shiftStartMin)

    const reservations = reservationsRaw ?? []

    /* ===============================
       4) girls / images
    =============================== */
    const [girlsRes, imagesRes] = await Promise.all([
      supabase.from('girls').select('id, name').in('id', girlIds),
      supabase
        .from('girl_images')
        .select('girl_id, image_url')
        .in('girl_id', girlIds)
        .order('sort_order', { ascending: true }),
    ])

    const girls = girlsRes.data ?? []
    const images = imagesRes.data ?? []

    const imageMap = new Map<string, string>()
    images.forEach(img => {
      if (!imageMap.has(img.girl_id)) {
        imageMap.set(img.girl_id, img.image_url)
      }
    })

    /* ===============================
       5) 判定
    =============================== */
    const result = girlIds.map(id => {
      const shiftRows = shiftsRaw.filter(s => s.therapist_id === id)
      if (!shiftRows.length) return null

      const shiftStartDate = dayjs.utc(shiftRows[0].start_time).toDate()
      const shiftEndDate = dayjs.utc(shiftRows[0].end_time).toDate()

      const shift = { start: shiftStartDate, end: shiftEndDate }

      const blocks = reservations
      .filter(r => r.girl_id === id)
      .map(r => ({
       start: dayjs.utc(r.start_time).toDate(),
       end: dayjs.utc(r.end_time).toDate(),
       }))
        .filter(b => b.start < b.end)

      const status = computeInstantStatus({
        now,
        shift,
        blocks,
        shortestCourseMinutes,
      })

      const girl = girls.find(g => g.id === id)
      if (!girl) return null

      return {
        girlId: girl.id,
        name: girl.name,
        imageUrl: imageMap.get(id) ?? null,
        shiftStart: dayjs(shiftStartDate).format('HH:mm'),
        shiftEnd: dayjs(shiftEndDate).format('HH:mm'),
        shiftStartTs: shiftStartDate.getTime(), // ← ソート用
        status: status.status,
        nextAt: status.nextStart
          ? dayjs(status.nextStart).format('HH:mm')
          : null,
      }
    }).filter(Boolean)

    /* ===============================
       6) 並び替え（ここだけ追加）
    =============================== */
    result.sort((a: any, b: any) => {

      // ① closed は最後尾
      if (a.status === 'closed' && b.status !== 'closed') return 1
      if (a.status !== 'closed' && b.status === 'closed') return -1

      // ② それ以外はシフト開始時間が早い順
      return a.shiftStartTs - b.shiftStartTs
    })

    return NextResponse.json({ date, girls: result })

  } catch (e) {
    console.error('[day-shifts] fatal error:', e)
    return NextResponse.json({ date: null, girls: [] }, { status: 500 })
  }
}