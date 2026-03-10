import dayjs from '@/lib/dayjs'

/* =========================================
   型定義
========================================= */

export type TimeBlock = {
  start: Date
  end: Date
}

export type ShiftRange = {
  start: Date
  end: Date
}

export type FitResult = {
  ok: boolean
  finishAt: Date | null
}

/* =========================================
   内部ユーティリティ
========================================= */

function normalizeBlocks(blocks: TimeBlock[]): TimeBlock[] {
  return blocks
    .filter(
      (b) =>
        b &&
        b.start instanceof Date &&
        b.end instanceof Date &&
        b.end > b.start
    )
    .sort((a, b) => a.start.getTime() - b.start.getTime())
}

/* =========================================
   指定時刻に入れるか？
========================================= */
export function canFitAtTime(params: {
  at: Date
  shift: ShiftRange
  blocks: TimeBlock[]
  shortestCourseMinutes: number
}): FitResult {

  const { at, shift, blocks, shortestCourseMinutes } = params

  if (!at || !shift.start || !shift.end)
    return { ok: false, finishAt: null }

  if (shortestCourseMinutes <= 0)
    return { ok: false, finishAt: null }

  if (shift.end <= shift.start)
    return { ok: false, finishAt: null }

  // シフト外
  if (at < shift.start || at >= shift.end)
    return { ok: false, finishAt: null }

  const finish = dayjs(at)
    .add(shortestCourseMinutes, 'minute')
    .toDate()

  // 🔥 終了ピッタリOK
  if (finish.getTime() > shift.end.getTime())
    return { ok: false, finishAt: null }

  const safeBlocks = normalizeBlocks(blocks)

  for (const block of safeBlocks) {

    if (!block.start || !block.end) continue

    // 🔥 予約終了まで完全ブロック（大手仕様）
const overlap =
  at < block.end &&
  finish > block.start

if (overlap)
  return { ok: false, finishAt: null }

  }

  return { ok: true, finishAt: finish }

}

/* =========================================
   シフト内の空き枠生成（完全安定版）
========================================= */

export function generateAvailableSlots(params: {
  shift: ShiftRange
  blocks: TimeBlock[]
  shortestCourseMinutes: number
  intervalMinutes?: number
}): Date[] {
  const {
    shift,
    blocks,
    shortestCourseMinutes,
    intervalMinutes = 30,
  } = params

  const result: Date[] = []

  if (!shift.start || !shift.end) return result
  if (shift.end <= shift.start) return result
  if (shortestCourseMinutes <= 0) return result
  if (intervalMinutes <= 0) return result

  const shiftStart = dayjs(shift.start)
  const shiftEnd = dayjs(shift.end)

console.log('SHIFT_DEBUG', {
  start: shiftStart.toISOString(),
  end: shiftEnd.toISOString(),
})

  const maxIterations =
    Math.ceil(
      shiftEnd.diff(shiftStart, 'minute') /
        intervalMinutes
    ) + 5

  let cursor = shiftStart
  let count = 0

  while (true) {
    if (count > maxIterations) {
      console.error('[SLOT_LOOP_GUARD]')
      break
    }

    // 🔥 終了ピッタリOKロジック
    const courseEnd = cursor
      .add(shortestCourseMinutes, 'minute')

    if (courseEnd.valueOf() > shiftEnd.valueOf())
      break

    const at = cursor.toDate()

    const { ok } = canFitAtTime({
      at,
      shift,
      blocks,
      shortestCourseMinutes,
    })

    if (ok) {
      result.push(at)
    }

    cursor = cursor.add(intervalMinutes, 'minute')
    count++
  }

  return result
}

/* =========================================
   次に入れる時間を探す（完全安定版）
========================================= */

export function findNextAvailableTime(params: {
  from: Date
  shift: ShiftRange
  blocks: TimeBlock[]
  shortestCourseMinutes: number
  intervalMinutes?: number
}): Date | null {
  const {
    from,
    shift,
    blocks,
    shortestCourseMinutes,
    intervalMinutes = 30,
  } = params

  if (!shift.start || !shift.end) return null
  if (shift.end <= shift.start) return null
  if (shortestCourseMinutes <= 0) return null
  if (intervalMinutes <= 0) return null

  const shiftStart = dayjs(shift.start)
  const shiftEnd = dayjs(shift.end)

  let cursor =
    from < shift.start
      ? shiftStart
      : dayjs(from)

  const maxLoops =
    Math.ceil(
      shiftEnd.diff(cursor, 'minute') /
        intervalMinutes
    ) + 5

  let loopCount = 0

  while (true) {
    if (loopCount > maxLoops) {
      console.error('[NEXT_TIME_LOOP_GUARD]')
      break
    }

    const courseEnd = cursor
      .add(shortestCourseMinutes, 'minute')

    // 🔥 終了ピッタリOK
    if (courseEnd.valueOf() > shiftEnd.valueOf())
      break

    const at = cursor.toDate()

    const { ok } = canFitAtTime({
      at,
      shift,
      blocks,
      shortestCourseMinutes,
    })

    if (ok) return at

    cursor = cursor.add(intervalMinutes, 'minute')
    loopCount++
  }

  return null
}