'use client'

import Link from 'next/link'
import dayjs from 'dayjs'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { NormalizedReservation } from './ReservationListClient'
import { updateReservationStatusAction } from './actions'

export default function ReservationRow({
  reservation,
  selected,
  onToggle,
}: {
  reservation: NormalizedReservation
  selected: boolean
  onToggle: (id: string) => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const {
    id,
    total_price,
    status,
    jst,
    customer_name,
    girl,
    course,
    start_time,
    visit_count,
    unread_count,
  } = reservation

  const isCompleted = status === 'completed'
  const isCanceled = status === 'canceled'

const now = dayjs.utc()
const minutesUntil = dayjs.utc(start_time).diff(now, 'minute')

const isSoon = minutesUntil >= 0 && minutesUntil <= 60

  const safeVisit = visit_count ?? 0

  const handleQuickUpdate = (reservationId: string, newStatus: string) => {
    if (newStatus === 'canceled' && !confirm('この予約を中止してもよろしいですか？')) return
    const formData = new FormData()
    formData.append('reservationId', reservationId)
    formData.append('status', newStatus)

    startTransition(async () => {
      try {
        await updateReservationStatusAction(formData)
        router.refresh()
      } catch {
        alert('更新に失敗しました')
      }
    })
  }

  const handleOpenChat = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    startTransition(async () => {
      try {
        const res = await fetch('/api/admin/chat/open', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reservation_id: id }),
        })
        if (!res.ok) throw new Error('open failed')
        const json: unknown = await res.json()
        const roomId =
          typeof json === 'object' && json !== null && 'room_id' in json && typeof (json as any).room_id === 'string'
            ? (json as any).room_id
            : null
        if (!roomId) throw new Error('invalid response')

        router.push(`/admin/chat/${roomId}`)
      } catch {
        alert('チャットを開けませんでした')
      }
    })
  }

  // ✅ 背景で状態を判別（枠じゃない）
  const bg =
    status === 'confirmed'
      ? 'bg-blue-50'
      : status === 'canceled'
        ? 'bg-red-50'
        : status === 'completed'
          ? 'bg-gray-50'
          : 'bg-white'

  const dim = isPending ? 'opacity-60' : ''

  return (
    <div className={`flex items-start gap-3 ${dim}`}>
      <input
        type="checkbox"
        checked={selected}
        disabled={isCompleted || isPending}
        onChange={() => onToggle(id)}
        className="mt-4 h-4 w-4 cursor-pointer rounded border-gray-300 text-blue-600 disabled:opacity-30"
      />

      {/* ✅ カード全体Link */}
      <Link
        href={`/admin/reservations/${id}`}
        className={`block w-full rounded-lg border border-gray-200 ${bg} shadow-sm transition hover:shadow ${isCompleted ? 'opacity-80' : ''}`}
      >
        <div className="flex items-stretch justify-between gap-4 px-4 py-3">
          {/* 左：予約情報 */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <div className="text-lg font-black text-gray-900">{jst.display}</div>

              {jst.isInstant && (
                <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-black text-red-700">即</span>
              )}

              {isSoon && (
                <span className="rounded bg-orange-100 px-2 py-0.5 text-xs font-black text-orange-700">
                  {minutesUntil}分後
                </span>
              )}

              {/* 来店回数 */}
              {safeVisit > 0 && (
                <span className="rounded bg-gray-900 px-2 py-0.5 text-xs font-black text-white">
                  来店{safeVisit}回
                </span>
              )}

              {/* 未読 */}
              {typeof unread_count === 'number' && unread_count > 0 && (
                <span className="rounded bg-blue-700 px-2 py-0.5 text-xs font-black text-white">
                  未読 {unread_count}
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-2 text-base font-bold text-gray-900">
              <span>{customer_name ?? 'ゲスト様'}</span>
              <span className="text-gray-300">/</span>
              <span className="truncate">{girl?.name ?? 'キャスト未設定'}</span>
              <span className="text-gray-300">/</span>
              <span className="truncate text-gray-700">{course?.name ?? 'コース未設定'}</span>
            </div>
          </div>

          {/* 右：料金＋操作（固定レイアウト） */}
          <div className="w-[220px] shrink-0 text-right">
            <div className="text-sm text-gray-500">料金</div>
            <div className="text-2xl font-black text-gray-900">¥{(total_price ?? 0).toLocaleString()}</div>

            <div className="mt-2 flex flex-col items-end gap-2">
              <StatusBadge status={status} />

              {/* 仮予約/確定/キャンセル（表示は状態で） */}
              {!isCompleted && !isCanceled && (
                <div className="flex items-center justify-end gap-2">
                  <button
                    disabled={isPending}
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      handleQuickUpdate(id, 'completed')
                    }}
                    className="h-8 rounded-md bg-green-600 px-4 text-sm font-black text-white shadow-sm transition hover:bg-green-700 active:scale-95 disabled:opacity-50"
                  >
                    完了
                  </button>
                  <button
                    disabled={isPending}
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      handleQuickUpdate(id, 'canceled')
                    }}
                    className="h-8 rounded-md border border-red-200 bg-white px-4 text-sm font-black text-red-700 shadow-sm transition hover:bg-red-50 active:scale-95 disabled:opacity-50"
                  >
                    キャンセル
                  </button>
                </div>
              )}

              {/* チャット（少し大きめ） */}
              <button
                disabled={isPending}
                onClick={handleOpenChat}
                className="h-9 w-full rounded-md bg-blue-700 px-4 text-sm font-black text-white shadow-sm transition hover:bg-blue-800 active:scale-95 disabled:opacity-50"
              >
                チャット
              </button>
            </div>
          </div>
        </div>
      </Link>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const styleMap: Record<string, string> = {
    pending: 'bg-gray-100 text-gray-700',
    confirmed: 'bg-blue-100 text-blue-700',
    completed: 'bg-gray-200 text-gray-800',
    canceled: 'bg-red-100 text-red-700',
  }
  const labelMap: Record<string, string> = {
    pending: '仮予約',
    confirmed: '確定',
    completed: '完了済',
    canceled: '中止',
  }
  return (
    <span className={`inline-block rounded px-3 py-1 text-sm font-black ${styleMap[status] ?? styleMap.pending}`}>
      {labelMap[status] ?? status}
    </span>
  )
}
