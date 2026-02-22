// app/api/admin/instant-hime/route.ts

import { NextResponse } from 'next/server'
import dayjs from '@/lib/dayjs'
import { createClient } from '@/lib/supabase/server'

type InstantStatus = 'instant' | 'next' | 'closed' | 'off'

interface InstantHimeResponse {
  girl_id?: string
  girl_name?: string
  shop_id?: string
  status: InstantStatus
  next_at?: string | null

  // 表示用（HH:mm）
  shift_start?: string | null
  shift_end?: string | null
}

type ShiftRow = {
  start_time: string | null
  end_time: string | null
  girls: {
    id: string
    name: string
    shop_id: string
  } | null
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const girlId = searchParams.get('girl_id')
    const shopId = searchParams.get('shop_id')

    const minCourseMinutes = Number(searchParams.get('min_course_minutes')) || 60

    if (!girlId || !shopId) {
      return NextResponse.json({ status: 'off' } as InstantHimeResponse, { status: 400 })
    }

    const supabase = createClient()

    // dayjsは「表示」はローカルでOKだが、DBは timestamptz 前提なので
    // パースは utc を固定（Invalid Date 対策）
    const now = dayjs()

    // shifts.date は date型（JST基準でOK）
    const today = now.format('YYYY-MM-DD')

    const { data: shiftData, error: shiftError } = await supabase
      .from('shifts')
      .select(
        `
          start_time,
          end_time,
          girls (
            id,
            name,
            shop_id
          )
        `
      )
      .eq('shop_id', shopId)
      .eq('therapist_id', girlId)
      .eq('date', today)
      .maybeSingle<ShiftRow>()

    if (shiftError || !shiftData || !shiftData.girls) {
      return NextResponse.json({ status: 'off' } as InstantHimeResponse)
    }
    if (!shiftData.start_time || !shiftData.end_time) {
      return NextResponse.json({ status: 'off' } as InstantHimeResponse)
    }

    // ★ここが最重要：utcで必ず解釈する
    const shiftStart = dayjs.utc(shiftData.start_time)
    const shiftEnd = dayjs.utc(shiftData.end_time)

    if (!shiftStart.isValid() || !shiftEnd.isValid()) {
      // ここに来るなら DB値か dayjs設定が壊れてる
      return NextResponse.json({ status: 'off' } as InstantHimeResponse)
    }

    const girl = shiftData.girls

    const shiftStartLabel = shiftStart.format('HH:mm')
    const shiftEndLabel = shiftEnd.format('HH:mm')

    // 予約取得：重なり判定に寄せる（安全）
    // ※ステータスは canceled（片L）で統一
    const { data: reservationsRaw } = await supabase
      .from('reservations')
      .select('start_time, end_time, status')
      .eq('therapist_id', girlId) // ここはあなたのDBに合わせて必要なら girl_id に直す
      .neq('status', 'canceled')
      .lt('start_time', shiftEnd.toISOString())
      .gt('end_time', shiftStart.toISOString())

    const sortedReservations = (reservationsRaw ?? [])
      .map((r) => ({
        start: dayjs.utc(r.start_time as string),
        end: dayjs.utc(r.end_time as string),
      }))
      .filter((r) => r.start.isValid() && r.end.isValid() && r.start.isBefore(r.end))
      .sort((a, b) => a.start.valueOf() - b.start.valueOf())

    // 判定カーソル（DBはUTCで組んでるので cursor もUTCで統一）
    let cursor = dayjs.utc().isAfter(shiftStart) ? dayjs.utc() : shiftStart.clone()

    for (const r of sortedReservations) {
      const need = cursor.clone().add(minCourseMinutes, 'minute')

      if (need.isSame(r.start) || need.isBefore(r.start)) {
        break
      }

      if (r.end.isAfter(cursor)) {
        cursor = r.end.clone()
      }
    }

    const canFinishInShift =
      cursor.clone().add(minCourseMinutes, 'minute').isSame(shiftEnd) ||
      cursor.clone().add(minCourseMinutes, 'minute').isBefore(shiftEnd)

    if (!canFinishInShift) {
      return NextResponse.json({
        girl_id: girl.id,
        girl_name: girl.name,
        shop_id: girl.shop_id,
        status: 'closed',
        next_at: null,
        shift_start: shiftStartLabel,
        shift_end: shiftEndLabel,
      } as InstantHimeResponse)
    }

    // “今すぐ”判定（UTC同士で比較）
    const isNow = cursor.isBefore(dayjs.utc().add(1, 'minute'))

    if (isNow) {
      return NextResponse.json({
        girl_id: girl.id,
        girl_name: girl.name,
        shop_id: girl.shop_id,
        status: 'instant',
        next_at: null,
        shift_start: shiftStartLabel,
        shift_end: shiftEndLabel,
      } as InstantHimeResponse)
    }

    return NextResponse.json({
      girl_id: girl.id,
      girl_name: girl.name,
      shop_id: girl.shop_id,
      status: 'next',
      next_at: cursor.format('HH:mm'),
      shift_start: shiftStartLabel,
      shift_end: shiftEndLabel,
    } as InstantHimeResponse)
  } catch (e) {
    console.error('[api/admin/instant-hime] Unexpected Error:', e)
    return NextResponse.json({ status: 'off' } as InstantHimeResponse, { status: 500 })
  }
}