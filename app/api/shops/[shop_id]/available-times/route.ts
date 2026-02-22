import { NextResponse } from 'next/server'
import dayjs from 'dayjs'
import { createClient } from '@/lib/supabase/server'
import { generateAvailableSlots } from '@/lib/domain/availabilityEngine'
import { getShortestCourseMinutes } from '@/lib/domain/getShortestCourse'

export async function GET(
  req: Request,
  { params }: { params: { shop_id: string } }
) {
  try {
    const { searchParams } = new URL(req.url)

    const shopId = params.shop_id
    const staffId = searchParams.get('staff_id')
    const dateParam = searchParams.get('date')

    if (!shopId || !dateParam) {
      return NextResponse.json([])
    }

    const supabase = createClient()

    const baseDate = dayjs(dateParam).startOf('day')
    const nextDate = baseDate.add(1, 'day')

    /* ===================================================
       1️⃣ 最短コース取得
    =================================================== */

    const shortestCourseMinutes =
      await getShortestCourseMinutes(supabase, shopId)

    /* ===================================================
       2️⃣ シフト取得（timestamp基準）
    =================================================== */

    const { data: shifts } = await supabase
      .from('shifts')
      .select('therapist_id, start_time, end_time, status')
      .eq('shop_id', shopId)
      .eq('status', 'time')
      .gte('start_time', baseDate.subtract(1, 'day').toISOString())
      .lte('end_time', nextDate.add(1, 'day').toISOString())

    if (!shifts || shifts.length === 0) {
      return NextResponse.json([])
    }

    /* ===================================================
       3️⃣ 予約取得
    =================================================== */

    const { data: reservations } = await supabase
      .from('reservations')
      .select('therapist_id, start_time, end_time, status')
      .eq('shop_id', shopId)
      .in('status', ['pending', 'confirmed'])
      .gte('start_time', baseDate.subtract(1, 'day').toISOString())
      .lte('end_time', nextDate.add(1, 'day').toISOString())

    const result: string[] = []

    /* ===================================================
       4️⃣ スロット生成
    =================================================== */

    for (const shift of shifts) {
      if (staffId && shift.therapist_id !== staffId) continue

      let start = dayjs(shift.start_time)
      let end = dayjs(shift.end_time)

      // 🔥 夜跨ぎ対応（plugin不要・型安全）
      if (end.valueOf() <= start.valueOf()) {
        end = end.add(1, 'day')
      }

      // 無限拡張防止
      const maxVisibleEnd = baseDate.add(2, 'day')
      if (end.valueOf() > maxVisibleEnd.valueOf()) {
        end = maxVisibleEnd
      }

      const blocks =
        reservations
          ?.filter((r) => r.therapist_id === shift.therapist_id)
          .map((r) => {
            let rStart = dayjs(r.start_time)
            let rEnd = dayjs(r.end_time)

            // 🔥 予約夜跨ぎ対応
            if (rEnd.valueOf() <= rStart.valueOf()) {
              rEnd = rEnd.add(1, 'day')
            }

            return {
              start: rStart.toDate(),
              end: rEnd.toDate(),
            }
          }) ?? []

      const slots = generateAvailableSlots({
        shift: {
          start: start.toDate(),
          end: end.toDate(),
        },
        blocks,
        intervalMinutes: 30,
        shortestCourseMinutes,
      })

      for (const slot of slots) {
  result.push(dayjs(slot).local().format('HH:mm'))
}
    }

    /* ===================================================
       5️⃣ 重複排除
    =================================================== */

    const uniqueSorted = Array.from(new Set(result)).sort()

    return NextResponse.json(uniqueSorted)
  } catch (e) {
    console.error('[AVAILABLE_TIMES_ERROR]', e)
    return NextResponse.json([])
  }
}
