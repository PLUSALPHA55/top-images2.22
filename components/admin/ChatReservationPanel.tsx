'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

type Reservation = {
  id: string
  start_at: string
  end_at: string
  status: string
  customers?: { name: string } | null
  girls?: { name: string } | null
  courses?: { name: string } | null
}

type Props = {
  roomId: string
}

export default function ChatReservationPanel({ roomId }: Props) {
  const [reservation, setReservation] = useState<Reservation | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!roomId) return

    const load = async () => {
      try {
        setLoading(true)
        const res = await fetch(
          `/api/admin/chat/room-info?room_id=${roomId}`,
          { cache: 'no-store' }
        )

        const json = await res.json()
        setReservation(json?.reservation ?? null)
      } catch {
        setReservation(null)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [roomId])

  /* -------------------------
     未ロード / 予約なし
  ------------------------- */
  if (loading) {
    return (
      <aside className="w-80 border-l flex items-center justify-center text-sm text-gray-400">
        読み込み中…
      </aside>
    )
  }

  if (!reservation) {
    return (
      <aside className="w-80 border-l flex items-center justify-center text-sm text-gray-400">
        予約情報はありません
      </aside>
    )
  }

  /* -------------------------
     予約あり
  ------------------------- */
  return (
    <aside className="w-80 border-l p-4 space-y-4 text-sm bg-white">
      <div className="font-semibold text-gray-900">予約情報</div>

      <div>
        <div className="text-gray-400">お客様</div>
        <div className="font-medium">
          {reservation.customers?.name ?? '-'}
        </div>
      </div>

      <div>
        <div className="text-gray-400">キャスト</div>
        <div className="font-medium">
          {reservation.girls?.name ?? '-'}
        </div>
      </div>

      <div>
        <div className="text-gray-400">コース</div>
        <div className="font-medium">
          {reservation.courses?.name ?? '-'}
        </div>
      </div>

      <div>
        <div className="text-gray-400">時間</div>
        <div className="font-medium">
          {new Date(reservation.start_at).toLocaleString('ja-JP')} 〜{' '}
          {new Date(reservation.end_at).toLocaleTimeString('ja-JP')}
        </div>
      </div>

      <div>
        <div className="text-gray-400">ステータス</div>
        <div className="font-medium">{reservation.status}</div>
      </div>

      <Link
        href={`/admin/reservations/${reservation.id}`}
        className="inline-block pt-2 text-blue-600 hover:underline"
      >
        予約詳細を開く →
      </Link>
    </aside>
  )
}
