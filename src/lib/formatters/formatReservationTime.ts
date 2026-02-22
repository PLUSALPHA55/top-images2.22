import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'

dayjs.extend(utc)
dayjs.extend(timezone)

const TZ = 'Asia/Tokyo'
const weekdayJP = ['日', '月', '火', '水', '木', '金', '土']

/**
 * UTC ISO文字列をJST表示用に変換する唯一の正解
 * - 秒なし（HH:mm）
 * - 日跨ぎ対応
 * - 曜日表示
 * - UTC→JST固定
 * - rawでdayjsも返す
 */
export function formatReservationTime(
  startISO: string | null | undefined,
  endISO: string | null | undefined
) {
  if (!startISO || !endISO) {
    return {
      date: '',
      weekday: '',
      time: '',
      full: '日時未設定',
      raw: { start: null as dayjs.Dayjs | null, end: null as dayjs.Dayjs | null },
      isCrossDay: false,
    }
  }

  // ✅ ここが超重要：UTCとして解釈→JSTへ固定変換
  const start = dayjs.utc(startISO).tz(TZ)
  const end = dayjs.utc(endISO).tz(TZ)

  const isCrossDay = !start.isSame(end, 'day')

  const date = start.format('MM/DD')
  const weekday = weekdayJP[start.day()]

  const startTime = start.format('HH:mm')
  const endTime = isCrossDay ? end.format('MM/DD HH:mm') : end.format('HH:mm')

  const timeRange = `${startTime}〜${endTime}`

  return {
    date,
    weekday,
    time: timeRange,
    full: `${date}(${weekday}) ${timeRange}`,
    raw: { start, end },
    isCrossDay,
  }
}
