'use client'

import { useEffect, useMemo, useState } from 'react'

/* =========================
   API と完全一致する型
   ========================= */

type Shift = {
  id: string
  date: string
  status: 'time' | 'holiday'
  start_at: string | null
  end_at: string | null
  memo: string | null
}

type Girl = {
  id: string
  name: string
  avatar_url: string | null
  shifts: Shift[]
}

export type WeeklyShiftsResult =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'ok'
      weekStart: string
      weekEnd: string
      businessFrom: string
      businessTo: string
      girls: Girl[]
    }

type Params = {
  weekStart?: string
  reloadKey?: number
}

/* =========================
   JST util（凍結）
   ========================= */

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function todayJstYmd(): string {
  const now = new Date()
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  return `${jst.getUTCFullYear()}-${pad2(jst.getUTCMonth() + 1)}-${pad2(
    jst.getUTCDate()
  )}`
}

function weekStartMondayJstYmd(baseYmd?: string): string {
  const ymd = baseYmd ?? todayJstYmd()
  const d = new Date(`${ymd}T00:00:00+09:00`)
  const day = d.getDay()
  const diff = (day + 6) % 7
  d.setDate(d.getDate() - diff)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/* =========================
   Hook
   ========================= */

export function useWeeklyShifts(params: Params = {}): WeeklyShiftsResult {
  const weekStart = useMemo(() => {
    return params.weekStart?.length
      ? params.weekStart
      : weekStartMondayJstYmd()
  }, [params.weekStart])

  const [state, setState] = useState<WeeklyShiftsResult>({
    status: 'loading',
  })

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      try {
        setState({ status: 'loading' })

        const qs = new URLSearchParams({ week_start: weekStart })
        const res = await fetch(`/api/admin/shifts/week?${qs}`, {
          cache: 'no-store',
        })
        if (!res.ok) throw new Error('fetch_failed')

        const json = await res.json()

        if (!cancelled) {
          setState({
            status: 'ok',
            weekStart: json.weekStart,
            weekEnd: json.weekEnd,
            businessFrom: json.businessFrom,
            businessTo: json.businessTo,
            girls: json.girls,
          })
        }
      } catch (e) {
        if (!cancelled) {
          setState({
            status: 'error',
            message: e instanceof Error ? e.message : 'unknown_error',
          })
        }
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [weekStart, params.reloadKey])

  return state
}