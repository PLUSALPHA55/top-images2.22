'use client'

import { useEffect, useRef } from 'react'
import dayjs from '@/lib/dayjs'
import { cn } from '@/lib/utils'

type Props = {
  days: dayjs.Dayjs[]
  activeDay: dayjs.Dayjs
  onChange: (d: dayjs.Dayjs) => void
}

export default function DateTabSlider({
  days,
  activeDay,
  onChange,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const activeRef = useRef<HTMLButtonElement | null>(null)

  /* 中央寄せ */
  useEffect(() => {
    const container = containerRef.current
    const active = activeRef.current
    if (!container || !active) return

    const scrollTo =
      active.offsetLeft -
      container.offsetWidth / 2 +
      active.offsetWidth / 2

    container.scrollTo({
      left: scrollTo,
      behavior: 'smooth',
    })
  }, [activeDay])

  return (
    <div
      ref={containerRef}
      className="
        flex
        overflow-x-auto
        bg-stone-50
        border-b
        snap-x snap-mandatory
        no-scrollbar
      "
      style={{
        WebkitOverflowScrolling: 'touch',
        scrollBehavior: 'smooth',
      }}
    >
      {days.map((d) => {
        const isActive = d.isSame(activeDay, 'day')

        return (
          <button
            key={d.toISOString()}
            ref={isActive ? activeRef : null}
            onClick={() => onChange(d)}
            className={cn(
              `
              snap-center
              flex-shrink-0
              min-w-[72px]
              px-4 py-3
              text-center
              transition-all
              `,
              isActive
                ? 'bg-white text-cyan-600 font-bold border-b-2 border-cyan-500'
                : 'text-gray-400'
            )}
          >
            <div className="text-[10px]">
              {d.format('MM/DD')}
            </div>
            <div className="text-xs">
              {['日','月','火','水','木','金','土'][d.day()]}
            </div>
          </button>
        )
      })}
    </div>
  )
}