// src/lib/domain/instantHimeEngine.ts
// =======================================================
// 即ヒメ（今すぐ案内可）エンジン：判定ロジック一本化（DB非依存）
// - 入力：本日のシフト、既存予約（ブロッキング対象）、最短コース分、現在時刻
// - 出力：available / next / closed の3択 + nextStart(必要時)
// =======================================================

export type InstantStatus = 'available' | 'next' | 'closed'

export type TimeRange = {
  start: Date
  end: Date
}

export type Shift = {
  start: Date
  end: Date
}

export type ReservationBlock = {
  start: Date
  end: Date
}

export type InstantResult = {
  status: InstantStatus
  nextStart: Date | null
}

/**
 * 単一キャストの即ヒメ判定
 *
 * ルール：
 * - 出力は available / next / closed の3択
 * - 基準は「最短コース分」が連続で入るか
 * - 出勤前は絶対 available にしない
 * - 毎回シフト + 予約 + now から再計算
 * - ✅ 日跨ぎ（例：11:00〜03:00）を必ず扱える
 */
export function computeInstantStatus(args: {
  now: Date
  shift: Shift
  blocks: ReservationBlock[]
  shortestCourseMinutes: number
}): InstantResult {
  const { now, shift, blocks, shortestCourseMinutes } = args

  // 安全ガード（入力の存在）
  if (!isDate(now) || !isDate(shift.start) || !isDate(shift.end)) {
    return { status: 'closed', nextStart: null }
  }

  if (!Number.isFinite(shortestCourseMinutes) || shortestCourseMinutes <= 0) {
    return { status: 'closed', nextStart: null }
  }

  // ===================================================
  // ✅ ここが「日跨ぎ」最重要：シフトを正規化
  // - end <= start の場合、end を翌日にずらす
  // ===================================================
  const normalizedShift = normalizeOvernightRange({
    start: shift.start,
    end: shift.end,
  })

  if (!isValidRange(normalizedShift.start, normalizedShift.end)) {
    return { status: 'closed', nextStart: null }
  }

  // ✅ 以後は必ず normalizedShift を使う
  const shiftStart = normalizedShift.start
  const shiftEnd = normalizedShift.end

  // シフト終了済み（※正規化後なので日跨ぎでも正しく判定できる）
  if (now.getTime() >= shiftEnd.getTime()) {
    return { status: 'closed', nextStart: null }
  }

  // ===================================================
  // ブロック（予約）を「正規化シフト範囲内にクリップ→マージ」
  // ===================================================
  const merged = mergeRanges(
    blocks
      .filter((b) => isDate(b.start) && isDate(b.end))
      .map((b) => clipRange(b.start, b.end, shiftStart, shiftEnd))
      .filter((r): r is TimeRange => r !== null)
      .filter((r) => isValidRange(r.start, r.end))
      .sort((a, b) => a.start.getTime() - b.start.getTime())
  )

  // ===================================================
  // ✅ 出勤前（now < shiftStart）は available にしない
  // ===================================================
  if (now.getTime() < shiftStart.getTime()) {
    const startAt = ceilToMinute(shiftStart)

    if (canStartAt(startAt, { start: shiftStart, end: shiftEnd }, merged, shortestCourseMinutes)) {
      return { status: 'next', nextStart: startAt }
    }

    const next = findNextStart(startAt, { start: shiftStart, end: shiftEnd }, merged, shortestCourseMinutes)
    if (next) {
      return { status: 'next', nextStart: next }
    }

    return { status: 'closed', nextStart: null }
  }

  // ===================================================
  // 出勤中（now >= shiftStart && now < shiftEnd）
  // ===================================================
  const cursor = ceilToMinute(now)

  if (canStartAt(cursor, { start: shiftStart, end: shiftEnd }, merged, shortestCourseMinutes)) {
    return { status: 'available', nextStart: null }
  }

  const next = findNextStart(cursor, { start: shiftStart, end: shiftEnd }, merged, shortestCourseMinutes)
  if (next) {
    return { status: 'next', nextStart: next }
  }

  return { status: 'closed', nextStart: null }
}

/*** 並び替えキー（管理画面用）*/
export function getInstantSortKey(args: {
  status: InstantStatus
  shiftStart: Date
  nextStart: Date | null
}): { group: number; time: number } {

  // group定義はそのまま
  const groupMap: Record<InstantStatus, number> = {
    available: 0,
    next: 1,
    closed: 2,
  }

  let time: number

  if (args.status === 'available') {
    time = args.shiftStart.getTime()
  } else if (args.status === 'next' && args.nextStart) {
    time = args.nextStart.getTime()
  } else {
    // 🔥 closedは強制的に最後尾
    time = Number.MAX_SAFE_INTEGER
  }

  return { group: groupMap[args.status], time }
}

// =======================================================
// 内部ヘルパー
// =======================================================

function isDate(v: unknown): v is Date {
  return v instanceof Date && !Number.isNaN(v.getTime())
}

function isValidRange(start: Date, end: Date): boolean {
  return isDate(start) && isDate(end) && start.getTime() < end.getTime()
}

/**
 * ✅ 日跨ぎ正規化
 * - end <= start のとき end を +1 day
 * 例：start=2026-02-18 11:00, end=2026-02-18 03:00
 *  -> end=2026-02-19 03:00
 */
function normalizeOvernightRange(range: TimeRange): TimeRange {
  const { start, end } = range
  if (!isDate(start) || !isDate(end)) return range

  if (end.getTime() <= start.getTime()) {
    const endPlus = new Date(end.getTime() + 24 * 60 * 60 * 1000)
    return { start, end: endPlus }
  }

  return range
}

function ceilToMinute(d: Date): Date {
  const ms = 60_000
  return new Date(Math.ceil(d.getTime() / ms) * ms)
}

function clipRange(
  start: Date,
  end: Date,
  min: Date,
  max: Date
): TimeRange | null {
  const s = start.getTime() < min.getTime() ? min : start
  const e = end.getTime() > max.getTime() ? max : end
  if (s.getTime() >= e.getTime()) return null
  return { start: s, end: e }
}

function mergeRanges(ranges: TimeRange[]): TimeRange[] {
  if (ranges.length === 0) return []

  const out: TimeRange[] = []
  let cur = { ...ranges[0] }

  for (let i = 1; i < ranges.length; i++) {
    const r = ranges[i]
    if (r.start.getTime() <= cur.end.getTime()) {
      cur.end = new Date(Math.max(cur.end.getTime(), r.end.getTime()))
    } else {
      out.push(cur)
      cur = { ...r }
    }
  }

  out.push(cur)
  return out
}

function canStartAt(
  startAt: Date,
  shift: Shift,
  mergedBlocks: TimeRange[],
  minutes: number
): boolean {
  const needMs = minutes * 60_000
  const endNeed = new Date(startAt.getTime() + needMs)

  if (endNeed.getTime() > shift.end.getTime()) return false
  if (startAt.getTime() < shift.start.getTime()) return false

  return !hasOverlap({ start: startAt, end: endNeed }, mergedBlocks)
}

function findNextStart(
  from: Date,
  shift: Shift,
  mergedBlocks: TimeRange[],
  minutes: number
): Date | null {
  const needMs = minutes * 60_000
  const windows = buildFreeWindows(shift, mergedBlocks)

  for (const w of windows) {
    const startAt = ceilToMinute(maxDate(from, w.start))
    const endNeed = new Date(startAt.getTime() + needMs)
    if (endNeed.getTime() <= w.end.getTime()) {
      return startAt
    }
  }

  return null
}

function buildFreeWindows(
  shift: Shift,
  mergedBlocks: TimeRange[]
): TimeRange[] {
  const out: TimeRange[] = []

  if (mergedBlocks.length === 0) {
    return [{ start: shift.start, end: shift.end }]
  }

  const first = mergedBlocks[0]
  if (shift.start.getTime() < first.start.getTime()) {
    out.push({ start: shift.start, end: first.start })
  }

  for (let i = 0; i < mergedBlocks.length - 1; i++) {
    const a = mergedBlocks[i]
    const b = mergedBlocks[i + 1]
    if (a.end.getTime() < b.start.getTime()) {
      out.push({ start: a.end, end: b.start })
    }
  }

  const last = mergedBlocks[mergedBlocks.length - 1]
  if (last.end.getTime() < shift.end.getTime()) {
    out.push({ start: last.end, end: shift.end })
  }

  return out.filter((r) => isValidRange(r.start, r.end))
}

function hasOverlap(
  target: TimeRange,
  mergedBlocks: TimeRange[]
): boolean {
  const s = target.start.getTime()
  const e = target.end.getTime()

  for (const b of mergedBlocks) {
    const bs = b.start.getTime()
    const be = b.end.getTime()
    if (s < be && bs < e) return true
    if (bs >= e) break
  }

  return false
}

function maxDate(a: Date, b: Date): Date {
  return a.getTime() >= b.getTime() ? a : b
}
