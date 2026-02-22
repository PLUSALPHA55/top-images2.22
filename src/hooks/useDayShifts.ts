import { useEffect, useState } from 'react'
import type { CastCardProps } from '@/components/shops/CastCard'

/* =========================
   型定義（API完全一致）
========================= */

// APIが返却する1人分
export type DayShiftGirl = CastCardProps

interface DayShiftsResponse {
  date: string | null
  instantCount: number
  girls: DayShiftGirl[]
}

/* =========================
   Hook
========================= */
export function useDayShifts(
  shopId: string | null | undefined,
  date: string | null | undefined,
  minCourseMinutes: number = 60
) {
  const [data, setData] = useState<DayShiftsResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!shopId || !date) {
      setData({
        date: date ?? null,
        instantCount: 0,
        girls: [],
      })
      return
    }

    let isMounted = true

    const fetchDayShifts = async () => {
      setLoading(true)
      setError(null)

      try {
        const params = new URLSearchParams({
          shop_id: shopId,
          date,
          min_course_minutes: String(minCourseMinutes),
        })

        const res = await fetch(`/api/shops/day-shifts?${params.toString()}`)

        if (!res.ok) {
          throw new Error(`HTTP Error: ${res.status}`)
        }

        const json: DayShiftsResponse = await res.json()

        if (isMounted) {
          setData(json)
        }
      } catch (e) {
        if (isMounted) {
          console.error('[useDayShifts] fetch failed:', e)
          setError('出勤情報の取得に失敗しました')
          setData({
            date,
            instantCount: 0,
            girls: [],
          })
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    fetchDayShifts()

    return () => {
      isMounted = false
    }
  }, [shopId, date, minCourseMinutes])

  return {
    data,
    girls: data?.girls ?? [],
    instantCount: data?.instantCount ?? 0,
    shortestCourseMinutes: minCourseMinutes, // UIで使うためそのまま返す
    loading,
    error,
  }
}
