'use client'

import { useEffect, useState } from 'react'

type Shift = {
  date: string
  start_time: string
  end_time: string
}

type Girl = {
  girl_id: string
  girl_name: string
  sort_order: number
  shifts: Shift[]
}

type Result =
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'ok'
      girls: Girl[]
    }

export function usePublicWeeklyShifts(
  shopId: string,
  weekStart: string
): Result {
  const [result, setResult] = useState<Result>({ status: 'loading' })

  useEffect(() => {
    if (!shopId || !weekStart) return

    const fetchData = async () => {
      try {
        const params = new URLSearchParams({
          shop_id: shopId,
          week_start: weekStart,
        })

        const res = await fetch(
          `/api/public/shifts?${params.toString()}`,
          { cache: 'no-store' }
        )

        if (!res.ok) throw new Error('fetch failed')

        const json: {
          rows: {
            girl_id: string
            girl_name: string
            girl_sort_order: number
            date: string
            start_time: string
            end_time: string
          }[]
        } = await res.json()

        const map = new Map<string, Girl>()

        for (const row of json.rows ?? []) {
          if (!map.has(row.girl_id)) {
            map.set(row.girl_id, {
              girl_id: row.girl_id,
              girl_name: row.girl_name,
              sort_order: row.girl_sort_order,
              shifts: [],
            })
          }

          map.get(row.girl_id)!.shifts.push({
            date: row.date,
            start_time: row.start_time,
            end_time: row.end_time,
          })
        }

        setResult({
          status: 'ok',
          girls: Array.from(map.values()).sort(
            (a, b) => a.sort_order - b.sort_order
          ),
        })
      } catch (e) {
        console.error('[usePublicWeeklyShifts]', e)
        setResult({ status: 'error' })
      }
    }

    fetchData()
  }, [shopId, weekStart])

  return result
}
