'use client'

import { useMemo, useState } from 'react'
import dayjs from 'dayjs'
import { useRouter } from 'next/navigation'
import { formatReservationTime } from '@/lib/formatters/formatReservationTime'
import { isInstantNow } from '@/lib/time/isInstantNow'
import ReservationRow from './ReservationRow'

// --- Types ---
type Reservation = {
  id: string
  start_time: string
  end_time: string
  total_price: number
  status: string
  customer_name?: string | null
  girl?: { id: string; name: string } | null
  course?: { id: string; name: string } | null
  ltv?: number
  visit_count?: number
  cancel_count?: number
  no_show_count?: number

  // ✅ 追加（あれば表示、無ければ無視：既存破壊しない）
  unread_count?: number | null
}

export type NormalizedReservation = Reservation & {
  jst: { display: string; isInstant: boolean }
}

const normalizeReservation = (r: Reservation): NormalizedReservation => {
  const jstFormat = formatReservationTime(r.start_time, r.end_time)
  return {
    ...r,
    jst: {
      display: jstFormat.full,
      isInstant: isInstantNow(r.start_time, r.end_time),
    },
  }
}

type FilterMode = 'today' | 'tomorrow' | 'all'
type StatusFilter = 'all' | 'pending' | 'confirmed' | 'completed' | 'canceled'

export default function ReservationListClient({ reservations }: { reservations: Reservation[] }) {
  const router = useRouter()

  const [mode, setMode] = useState<FilterMode>('today')
  const [date, setDate] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [keyword, setKeyword] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [isUpdating, setIsUpdating] = useState(false)

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleBulkComplete = async () => {
    if (!confirm(`${selectedIds.length}件を完了にしますか？`)) return

    setIsUpdating(true)
    try {
      const res = await fetch('/api/admin/reservations/bulk-complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds }),
      })
      if (!res.ok) throw new Error('Bulk update failed')
      setSelectedIds([])
      router.refresh()
    } catch {
      alert('更新に失敗しました')
    } finally {
      setIsUpdating(false)
    }
  }

  const filteredReservations = useMemo(() => {
    let list = [...reservations]

    // 1) 日付フィルタ
    if (date) {
      list = list.filter((r) => dayjs(r.start_time).isSame(dayjs(date), 'day'))
    } else {
      const today = dayjs().startOf('day')
      if (mode === 'today') list = list.filter((r) => dayjs(r.start_time).isSame(today, 'day'))
      else if (mode === 'tomorrow')
        list = list.filter((r) => dayjs(r.start_time).isSame(today.add(1, 'day'), 'day'))
    }

    // 2) ステータスフィルタ
    if (statusFilter !== 'all') list = list.filter((r) => r.status === statusFilter)

    // 3) キーワード検索
    if (keyword.trim()) {
      const k = keyword.toLowerCase()
      list = list.filter(
        (r) =>
          (r.girl?.name ?? '').toLowerCase().includes(k) ||
          (r.customer_name ?? '').toLowerCase().includes(k) ||
          (r.course?.name ?? '').toLowerCase().includes(k)
      )
    }

    // ✅ 4) 並び順（早い順）←あなたの指定どおり “ここ”
    list.sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())

    return list.map(normalizeReservation)
  }, [reservations, mode, date, statusFilter, keyword])

  const todayRevenue = filteredReservations.reduce((sum, r) => sum + (r.total_price ?? 0), 0)

  return (
    <div className="space-y-3">
      {/* 集計 */}
      <div className="flex items-center gap-6 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-sm">
        <div className="text-sm">
          <span className="text-gray-500">表示件数：</span>
          <span className="text-lg font-black">{filteredReservations.length}</span>
          <span className="text-gray-500">件</span>
        </div>
        <div className="text-sm">
          <span className="text-gray-500">売上合計：</span>
          <span className="text-lg font-black text-blue-700">¥{todayRevenue.toLocaleString()}</span>
        </div>
      </div>

      {/* フィルタ */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1">
            {(['today', 'tomorrow', 'all'] as FilterMode[]).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m)
                  setDate('')
                }}
                className={`h-8 rounded-md border px-3 text-sm font-bold transition ${
                  mode === m && !date ? 'bg-black text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {m === 'today' && '今日'}
                {m === 'tomorrow' && '明日'}
                {m === 'all' && '全件'}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="h-8 rounded-md border border-gray-200 bg-white px-2 text-sm font-bold text-gray-700 outline-none focus:ring-1 focus:ring-black"
          >
            <option value="all">全ステータス</option>
            <option value="pending">仮予約</option>
            <option value="confirmed">確定</option>
            <option value="completed">完了済</option>
            <option value="canceled">中止</option>
          </select>

          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-8 rounded-md border border-gray-200 bg-white px-2 text-sm font-bold outline-none focus:ring-1 focus:ring-black"
          />

          <input
            type="text"
            placeholder="キャスト / 顧客名 / コース検索"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="h-8 w-64 rounded-md border border-gray-200 bg-white px-3 text-sm outline-none focus:ring-1 focus:ring-black"
          />
        </div>

        <button
          disabled={selectedIds.length === 0 || isUpdating}
          onClick={handleBulkComplete}
          className="h-9 rounded-md bg-green-600 px-4 text-sm font-black text-white shadow-sm transition hover:bg-green-700 disabled:bg-gray-100 disabled:text-gray-400"
        >
          {isUpdating ? '処理中...' : `${selectedIds.length}件を一括完了`}
        </button>
      </div>

      {/* リスト */}
      <div className="space-y-2">
        {filteredReservations.length === 0 ? (
          <div className="rounded-lg border border-dashed py-16 text-center text-gray-400">該当する予約はありません</div>
        ) : (
          filteredReservations.map((r) => (
            <ReservationRow key={r.id} reservation={r} selected={selectedIds.includes(r.id)} onToggle={toggleSelect} />
          ))
        )}
      </div>
    </div>
  )
}
