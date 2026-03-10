'use client'

import { useEffect, useMemo, useState } from 'react'
import dayjs from '@/lib/dayjs'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'

type Props = {
  girlId?: string
  courseMinutes: number
  shopId: string
  course_id: string
  initialDate?: string
}

type SlotUi = {
  hhmm: string
  startIso: string
  endIso: string
}

/* =========================================
   営業基準 start / end ISO 作成（完全安定版）
========================================= */
function buildStartEndIso(params: {
  businessDateYmd: string
  hhmm: string
  courseMinutes: number
}): { startIso: string; endIso: string } {
  const { businessDateYmd, hhmm, courseMinutes } = params

  // JST固定生成
  let start = dayjs(`${businessDateYmd}T${hhmm}:00+09:00`)

  const hour = Number(hhmm.slice(0, 2))

  // 深夜帯（0〜5時）は翌日扱い
  if (hour < 6) {
    start = start.add(1, 'day')
  }

  let end = start.add(courseMinutes, 'minute')

  if (end.valueOf() <= start.valueOf()) {
    end = end.add(1, 'day')
  }

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  }
}

export default function TimeSelect_v1({
  girlId,
  courseMinutes,
  shopId,
  course_id,
  initialDate,
}: Props) {
  const router = useRouter()
console.log("🔥 props girlId:", girlId)
  /* =========================================
     14日分生成（今日基準）
  ========================================= */
  const [days] = useState(() => {
    const base = dayjs().startOf('day')
    const arr: dayjs.Dayjs[] = []
    for (let i = 0; i < 14; i++) {
      arr.push(base.add(i, 'day'))
    }
    return arr
  })

  /* =========================================
     初期日付（URL対応）
  ========================================= */
  const [activeDay, setActiveDay] = useState(() => {
    if (initialDate) {
      const parsed = dayjs(initialDate)
      if (parsed.isValid()) {
        return parsed.startOf('day')
      }
    }
    return dayjs().startOf('day')
  })

  const [times, setTimes] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  /* =========================================
     API取得（フリー完全対応）
  ========================================= */
  useEffect(() => {
    let aborted = false

    const load = async () => {
      setLoading(true)

      const dateYmd = activeDay.format('YYYY-MM-DD')

      const qs = new URLSearchParams({
        date: dateYmd,
      })

      if (girlId) {
        qs.append('staff_id', girlId)
      }

      try {
        const res = await fetch(
          `/api/shops/${shopId}/available-times?${qs.toString()}`,
          { cache: 'no-store' }
        )

        if (!res.ok) {
          if (!aborted) setTimes([])
          return
        }

        const json = await res.json()

        const list =
          Array.isArray(json)
            ? json
            : Array.isArray(json?.times)
            ? json.times
            : []

        if (!aborted) setTimes(list)
      } catch {
        if (!aborted) setTimes([])
      } finally {
        if (!aborted) setLoading(false)
      }
    }

    if (shopId) load()

    return () => {
      aborted = true
    }
  }, [activeDay, girlId, shopId])

  /* =========================================
     Slot生成（営業順ソート）
  ========================================= */
  const slots: SlotUi[] = useMemo(() => {
    const dateYmd = activeDay.format('YYYY-MM-DD')

    const raw = times.map((hhmm) => {
      const { startIso, endIso } = buildStartEndIso({
        businessDateYmd: dateYmd,
        hhmm,
        courseMinutes,
      })

      return { hhmm, startIso, endIso }
    })

    return raw.sort(
      (a, b) =>
        dayjs(a.startIso).valueOf() -
        dayjs(b.startIso).valueOf()
    )
  }, [times, activeDay, courseMinutes])

  /* =========================================
     過去判定（今日のみ）
  ========================================= */
  const now = dayjs()

  const isPast = (startIso: string) => {
    const start = dayjs(startIso)

    if (!activeDay.isSame(now, 'day')) {
      return false
    }

    return start.isBefore(now)
  }
console.log("🟡 TimeSelect_v1 girlId:", girlId)
  /* =========================================
     選択
  ========================================= */
const handleSelect = (slot: SlotUi) => {
  const qs = new URLSearchParams()

  qs.set('course_id', course_id)

  if (girlId) {
    qs.set('girl_id', girlId)
  }

  qs.set('start', slot.startIso)
  qs.set('end', slot.endIso)

  // ★ オプション引き継ぎ
  const extras = new URLSearchParams(window.location.search).get('extras')
  if (extras) {
    qs.set('extras', extras)
  }

  const finalUrl = `/shops/${shopId}/reserve/confirm?${qs.toString()}`

  console.log("🔥 PUSH URL:", finalUrl)

  router.push(finalUrl)
}
  /* =========================================
     UI
  ========================================= */
  return (
    <div className="w-full bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">

      {/* 日付横スライド */}
      <div className="flex overflow-x-auto bg-stone-50 border-b no-scrollbar">
        {days.map((d) => {
          const isActive = d.isSame(activeDay, 'day')

          return (
            <button
              key={d.toISOString()}
              onClick={() => setActiveDay(d)}
              className={cn(
                'flex-shrink-0 px-4 py-3 text-center transition-all min-w-[64px]',
                isActive
                  ? 'bg-white text-cyan-600 font-bold border-b-2 border-cyan-500'
                  : 'text-gray-400'
              )}
            >
              <div className="text-[10px]">{d.format('MM/DD')}</div>
              <div className="text-xs">
                {['日', '月', '火', '水', '木', '金', '土'][d.day()]}
              </div>
            </button>
          )
        })}
      </div>

      {/* 時間一覧 */}
      <div className="p-4">
        {loading ? (
          <div className="py-20 text-center text-gray-300 text-sm">
            読み込み中...
          </div>
        ) : slots.length === 0 ? (
          <div className="py-20 text-center text-gray-300 text-sm">
            予約可能な枠がありません
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {slots.map((slot, i) => {
              const disabled = isPast(slot.startIso)

console.log("🚨 handleSelect girlId:", girlId)

              return (
                <button
                  key={`${slot.hhmm}-${i}`}
                  disabled={disabled}
                  onClick={() => handleSelect(slot)}
                  className={cn(
                    'py-3 rounded-lg text-sm font-bold border transition-all',
                    disabled
                      ? 'bg-gray-50 border-transparent text-gray-300 cursor-not-allowed'
                      : 'border-cyan-100 text-cyan-700 hover:bg-cyan-50 active:scale-95'
                  )}
                >
                  {slot.hhmm}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}