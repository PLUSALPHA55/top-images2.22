import {
  INSTANT_STATUS,
  type InstantStatus,
} from '@/types/instant'

type Props = {
  status: InstantStatus
  nextAt?: string | null
  highlight?: boolean
}

export default function InstantHimeLabel({
  status,
  nextAt,
  highlight = false,
}: Props) {
  if (
    status === INSTANT_STATUS.OFF ||
    status === INSTANT_STATUS.CLOSED
  ) {
    return null
  }

  if (status === INSTANT_STATUS.INSTANT) {
    return (
      <span
        className={[
          'inline-block rounded px-2 py-0.5 text-xs font-semibold text-white',
          highlight ? 'bg-red-600 animate-pulse' : 'bg-red-500',
        ].join(' ')}
      >
        即ヒメ
      </span>
    )
  }

  return (
    <span className="text-xs text-muted-foreground">
      次回 {nextAt ?? '未定'}
    </span>
  )
}
