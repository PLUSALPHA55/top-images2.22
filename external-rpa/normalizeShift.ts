// external-rpa/normalizeShift.ts
import { RawShift, NormalizeResult } from './types'

/**
 * Shiftle → RPA 用 正規化
 *
 * ルール（超重要）:
 * - 未出勤日は触らない（skip）
 * - 出勤日は必ず上書き（変更・取り消し含む）
 * - start / end が欠けているものは事故防止で skip
 */
export function normalizeShifts(
  rawShifts: RawShift[]
): NormalizeResult {
  const apply: NormalizeResult['apply'] = []
  const skipped: NormalizeResult['skipped'] = []

  for (const shift of rawShifts) {
    // ① 未出勤日は完全スキップ
    if (shift.status !== 'working') {
      skipped.push(shift.date)
      continue
    }

    // ② 時間が揃っていないものは触らない（事故防止）
    if (!shift.start || !shift.end) {
      skipped.push(shift.date)
      continue
    }

    // ③ 正規化（ここで「上書き前提」が確定）
    apply.push({
      date: shift.date,
      start: shift.start,
      end: shift.end,
    })
  }

  return { apply, skipped }
}
