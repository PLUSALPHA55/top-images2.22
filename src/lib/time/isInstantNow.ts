import dayjs from 'dayjs'

/**
 * UTC ISO文字列をJSTの現在時刻と比較して判定
 * 憲法：UI側のズレをなくすため、比較は一貫してDayjsで行う
 */
export function isInstantNow(
  startISO: string | null | undefined,
  endISO: string | null | undefined
): boolean {
  if (!startISO || !endISO) return false

  const now = dayjs() 
  const start = dayjs(startISO)
  const end = dayjs(endISO)

  // 開始時刻ちょうど〜終了時刻ちょうど までを「接客中」とする
  return (now.isAfter(start) || now.isSame(start)) && 
         (now.isBefore(end) || now.isSame(end))
}