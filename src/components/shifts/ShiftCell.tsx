'use client'

import type { DisplayShift } from './ShiftGrid'

type Props = {
  shifts?: DisplayShift[] | null
  onClick?: () => void
}

export default function ShiftCell({ shifts, onClick }: Props) {
  const safe = Array.isArray(shifts) ? shifts : []
  const s = safe[0]

  const isEmpty = !s
  const isHoliday = !!s && s.type === 'holiday'
  const isTime = !!s && s.type === 'time'
  const memo = s?.memo?.trim() ? s.memo.trim() : null

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      className={[
        'relative h-full w-full cursor-pointer select-none',
        'border-r border-b border-gray-300',
        'px-2 py-2 text-sm',
        'hover:bg-gray-50',
        'group',
      ].join(' ')}
    >
      {isEmpty && (
        <>
          <div className="text-center text-gray-300">—</div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
            <span className="font-medium text-gray-500">＋ 追加</span>
          </div>
        </>
      )}

      {isHoliday && <div className="text-center font-medium text-gray-700">休み</div>}

      {isTime && (
        <div className="text-center font-medium text-gray-900">
          {s.start}〜{s.end}
        </div>
      )}

      {memo && (
        <div className="mt-1 text-left text-xs leading-snug text-gray-700 line-clamp-2">
          {memo}
        </div>
      )}
    </div>
  )
}
