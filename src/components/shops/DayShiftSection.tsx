'use client'

import { useMemo, useState, useEffect } from 'react'
import dayjs from '@/lib/dayjs'
import { cn } from '@/lib/utils'
import { useDayShifts } from '@/hooks/useDayShifts'
import { CastCard } from './CastCard'
import { computeInstantStatus } from '@/lib/domain/instantHimeEngine'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'

dayjs.extend(utc)
dayjs.extend(timezone)


interface DayShiftSectionProps {
  shopId: string
  isPc4Cols?: boolean
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

function pickTime(obj: unknown, keys: string[]): string | null {
  if (!obj || typeof obj !== 'object') return null
  const rec = obj as Record<string, unknown>
  for (const k of keys) {
    if (k in rec) {
      const v = rec[k]
      if (typeof v === 'string' && v.length > 0) return v
    }
  }
  return null
}

function toDateTime(value: string | null, selectedDate: string) {
  if (!value) return null
  if (/^\d{1,2}:\d{2}$/.test(value)) {
    return dayjs(`${selectedDate} ${value}`)
  }
  const d = dayjs(value)
  return d.isValid() ? d : null
}

export function DayShiftSection({ shopId, isPc4Cols = false }: DayShiftSectionProps) {

  const today = dayjs().startOf('day')

  const [weekOffset, setWeekOffset] = useState(0)
  const [shortestCourseMinutes, setShortestCourseMinutes] = useState(0)

  const start = today.add(weekOffset * 7, 'day')

  const days = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => start.add(i, 'day'))
  }, [start])

  const [selectedDate, setSelectedDate] = useState(today.format('YYYY-MM-DD'))

  const effectiveSelectedDate = useMemo(() => {
    const s = dayjs(selectedDate)
    if (s.isBefore(start) || s.isAfter(start.add(6, 'day'))) {
      return start.format('YYYY-MM-DD')
    }
    return selectedDate
  }, [selectedDate, start])

  const { girls, loading, error } = useDayShifts(shopId, effectiveSelectedDate)

  // 店舗最短コース取得
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/admin/settings/reservation')
        if (!res.ok) return
        const json = await res.json()
        setShortestCourseMinutes(json.min_course_minutes || 0)
      } catch (e) {
        console.error('min_course_minutes fetch error')
      }
    }

    load()
  }, [])

  const sortedGirls = useMemo(() => {

    const now = dayjs().tz('Asia/Tokyo').toDate()

    return [...girls].sort((a, b) => {

const aStart = toDateTime(pickTime(a, ['startTime','start_time']), effectiveSelectedDate)
let aEnd = toDateTime(pickTime(a, ['endTime','end_time']), effectiveSelectedDate)

if (aStart && aEnd && aEnd.isBefore(aStart)) {
  aEnd = aEnd.add(1, 'day')
}

const bStart = toDateTime(pickTime(b, ['startTime','start_time']), effectiveSelectedDate)
let bEnd = toDateTime(pickTime(b, ['endTime','end_time']), effectiveSelectedDate)

if (bStart && bEnd && bEnd.isBefore(bStart)) {
  bEnd = bEnd.add(1, 'day')
}

const aBlocks =
  Array.isArray((a as any).blocks)
    ? (a as any).blocks.map((block: any) => ({
        start: new Date(block.start),
        end: new Date(block.end),
      }))
    : []

const bBlocks =
  Array.isArray((b as any).blocks)
    ? (b as any).blocks.map((block: any) => ({
        start: new Date(block.start),
        end: new Date(block.end),
      }))
    : []

const aStatus = aStart && aEnd
  ? computeInstantStatus({
      now,
      shift: { start: aStart.toDate(), end: aEnd.toDate() },
      blocks: aBlocks,
      shortestCourseMinutes
    }).status
  : 'closed'

const bStatus = bStart && bEnd
  ? computeInstantStatus({
      now,
      shift: { start: bStart.toDate(), end: bEnd.toDate() },
      blocks: bBlocks,
      shortestCourseMinutes
    }).status
  : 'closed'

      if (aStatus === 'closed' && bStatus !== 'closed') return 1
      if (aStatus !== 'closed' && bStatus === 'closed') return -1

      if (aStart && bStart) {
        return aStart.diff(bStart)
      }

      return 0

    })

  }, [girls, effectiveSelectedDate, shortestCourseMinutes])

  return (
    <section className="bg-white">

      <div className="flex border-b overflow-x-auto bg-stone-50">

        {days.map((d) => {

          const key = d.format('YYYY-MM-DD')
          const isActive = key === effectiveSelectedDate

          return (
            <button
              key={key}
              onClick={() => setSelectedDate(key)}
              className={cn(
                'flex-1 py-2 flex flex-col items-center border-r',
                isActive && 'bg-cyan-50 border-b-2 border-b-cyan-500'
              )}
            >
              <span className="text-sm font-bold">
                {d.format('D')}
              </span>

              <span className="text-xs text-gray-500">
                ({WEEKDAYS[d.day()]})
              </span>

            </button>
          )
        })}

      </div>

      <div className="p-2">

        <div className={cn('grid gap-2 grid-cols-3', isPc4Cols && 'md:grid-cols-4')}>

          {loading ? (

            [...Array(6)].map((_, i) => (
              <div key={i} className="aspect-[3/4] bg-gray-100 animate-pulse rounded" />
            ))

          ) : error ? (

            <div className="col-span-full text-center text-xs text-red-400">
              情報の取得に失敗しました
            </div>

          ) : sortedGirls.length === 0 ? (

            <div className="col-span-full text-center text-xs text-gray-400">
              この日の出勤予定はありません
            </div>

          ) : (

            sortedGirls.map((girl) => (
              <CastCard key={girl.girlId} {...girl} />
            ))

          )}

        </div>

      </div>

    </section>
  )
}