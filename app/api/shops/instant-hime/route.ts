import { NextResponse } from 'next/server'
import dayjs from '@/lib/dayjs'
import { createClient } from '@/lib/supabase/server'
import { computeInstantStatus } from '@/lib/domain/instantHimeEngine'
import { getShortestCourseMinutes } from '@/lib/domain/getShortestCourse'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const shopId = searchParams.get('shop_id')
    const atParam = searchParams.get('at_ts')

    if (!shopId) return NextResponse.json([])

    const supabase = createClient()

    const now = atParam ? dayjs(atParam).toDate() : dayjs().toDate()
    const today = dayjs(now).format('YYYY-MM-DD')

    const shortestCourseMinutes =
      await getShortestCourseMinutes(supabase, shopId)

    /* =========================
       シフト取得
    ========================= */
    const { data: shifts } = await supabase
      .from('shifts')
      .select('therapist_id, start_time, end_time')
      .eq('shop_id', shopId)
      .eq('date', today)
      .eq('status', 'time')

    if (!shifts?.length) return NextResponse.json([])

    const girlIds = shifts.map((s) => s.therapist_id)

    /* =========================
       予約取得
    ========================= */
    const { data: reservations } = await supabase
      .from('reservations')
      .select('girl_id, start_time, end_time, status')
      .in('girl_id', girlIds)
      .eq('shop_id', shopId)
      .neq('status', 'canceled')

    /* =========================
       girls
    ========================= */
   const { data: girls } = await supabase
  .from('girls')
  .select('id, name, instant_comment')
  .in('id', girlIds)

    /* =========================
       images
    ========================= */
    const { data: images } = await supabase
      .from('girl_images')
      .select('girl_id, image_url')
      .in('girl_id', girlIds)
      .order('sort_order', { ascending: true })

    const imageMap = new Map<string, string>()
    images?.forEach((img) => {
      if (!imageMap.has(img.girl_id)) {
        imageMap.set(img.girl_id, img.image_url)
      }
    })

    /* =========================
       即ヒメ判定（日跨ぎ完全対応）
    ========================= */
    const result = shifts
      .map((shift) => {
        const girl = girls?.find((g) => g.id === shift.therapist_id)
        if (!girl) return null

        // 🔥 日跨ぎ補正（超重要）
        let shiftStart = dayjs(shift.start_time)
        let shiftEnd = dayjs(shift.end_time)

        if (shiftEnd.isBefore(shiftStart) || shiftEnd.isSame(shiftStart)) {

          shiftEnd = shiftEnd.add(1, 'day')
        }

        // 🔥 予約ブロックも補正
        const blocks =
          reservations
            ?.filter((r) => r.girl_id === girl.id)
            .map((r) => {
              let rStart = dayjs(r.start_time)
              let rEnd = dayjs(r.end_time)

              if (rEnd.isBefore(rStart) || rEnd.isSame(rStart)) {

                rEnd = rEnd.add(1, 'day')
              }

              return {
                start: rStart.toDate(),
                end: rEnd.toDate(),
              }
            }) ?? []

        const status = computeInstantStatus({
          now,
          shift: {
            start: shiftStart.toDate(),
            end: shiftEnd.toDate(),
          },
          blocks,
          shortestCourseMinutes,
        })

        // 即ヒメは available のみ返す
        if (status.status !== 'available') return null

        return {
          id: girl.id,
          name: girl.name,
          imageUrl: imageMap.get(girl.id) ?? null,
          instant_status: status.status,
          next_time: status.nextStart
            ? dayjs(status.nextStart).format('HH:mm')
            : null,

            shift_start: shiftStart.toISOString(),   // ← 追加
            tag: girl.instant_comment ?? null,       // ← 追加
        }
      })
      .filter(Boolean)

    return NextResponse.json(result)
  } catch (e) {
    console.error('[INSTANT_HIME_ERROR]', e)
    return NextResponse.json([])
  }
}
