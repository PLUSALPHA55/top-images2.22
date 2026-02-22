import dayjs from '@/lib/dayjs'
import {
  INSTANT_STATUS,
  type InstantStatus,
} from '@/types/instant'

type Props = {
  status: InstantStatus
  nextAt?: string | null
}

export default function InstantHimeBadge({
  status,
  nextAt,
}: Props) {
  if (
    status === INSTANT_STATUS.OFF ||
    status === INSTANT_STATUS.CLOSED
  ) {
    return (
      <span className="text-xs text-neutral-400">
        受付終了
      </span>
    )
  }

  if (status === INSTANT_STATUS.NEXT) {
    const formatted =
      nextAt && dayjs(nextAt).isValid()
        ? dayjs(nextAt).format('HH:mm')
        : '未定'

    return (
      <span className="text-xs text-yellow-600">
        次回 {formatted}〜
      </span>
    )
  }

  return (
    <span className="rounded bg-red-600 px-2 py-1 text-xs text-white">
      即ヒメ
    </span>
  )
}