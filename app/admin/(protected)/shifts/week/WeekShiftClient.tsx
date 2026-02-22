'use client'

import { useState } from 'react'
import ShiftGrid from '@/components/shifts/ShiftGrid'
import { useWeeklyShifts } from '@/hooks/admin/shifts/useWeeklyShifts'

type Props = {
  shopId: string
}

/* =========================
   util（凍結）
========================= */
function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00+09:00`)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

/* =========================
   Component
========================= */
export default function WeekShiftClient({ shopId }: Props) {
 const [weekStart, setWeekStart] = useState<string>(() => {
  const now = new Date()
  return now.toISOString().slice(0, 10)
})

  const [reloadKey, setReloadKey] = useState(0)

  const result = useWeeklyShifts({
    weekStart,
    reloadKey,
  })

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <button
          className="rounded border px-2 py-1"
          onClick={() => setWeekStart((prev) => addDays(prev, -7))}
        >
          ＜
        </button>

        <div className="text-sm font-medium">
          {result.status === 'ok'
            ? `${result.weekStart} 〜 ${result.weekEnd}`
            : '読み込み中'}
        </div>

        <button
          className="rounded border px-2 py-1"
          onClick={() => setWeekStart((prev) => addDays(prev, 7))}
        >
          ＞
        </button>
      </div>

      {result.status === 'loading' && (
        <div className="text-sm text-gray-600">読み込み中...</div>
      )}

      {result.status === 'error' && (
        <div className="text-sm text-red-600">取得エラー: {result.message}</div>
      )}

      {result.status === 'ok' && (
        <ShiftGrid
          weekStart={result.weekStart}
          girls={result.girls}
          businessFrom={result.businessFrom}
          businessTo={result.businessTo}
          onReload={() => setReloadKey((v) => v + 1)}
        />
      )}
    </div>
  )
}
