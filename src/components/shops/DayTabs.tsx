'use client'

import dayjs from '@/lib/dayjs'

export function DayTabs({
  baseDate,
  selectedDate,
  onSelect,
  onNext,
}: {
  baseDate: dayjs.Dayjs
  selectedDate: string
  onSelect: (date: string) => void
  onNext: () => void
}) {
  const dates = Array.from({ length: 7 }).map((_, i) =>
    baseDate.add(i, 'day')
  )

  return (
    <div className="flex items-center gap-2 overflow-x-auto">
      {dates.map(d => {
        const dateStr = d.format('YYYY-MM-DD')
        const isSelected = dateStr === selectedDate

        return (
          <button
            key={dateStr}
            onClick={() => onSelect(dateStr)}
            className={`flex flex-col items-center justify-center w-12 h-14 rounded-md border text-sm
              ${
                isSelected
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-gray-700 border-gray-300'
              }`}
          >
            <span className="text-lg font-semibold">{d.format('D')}</span>
            <span className="text-xs">{d.format('ddd')}</span>
          </button>
        )
      })}

      <button
        onClick={onNext}
        className="flex items-center justify-center w-10 h-14 rounded-md border bg-gray-100 text-gray-700"
      >
        ▶︎
      </button>
    </div>
  )
}