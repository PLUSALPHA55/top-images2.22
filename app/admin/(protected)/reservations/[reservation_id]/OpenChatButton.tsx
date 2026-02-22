'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

type Props = {
  reservationId: string
}

export default function OpenChatButton({ reservationId }: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const openChat = async () => {
    try {
      setLoading(true)
      setError(null)

      const res = await fetch('/api/admin/chat/open', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ reservation_id: reservationId }),
      })

      if (!res.ok) {
        throw new Error('チャットの準備に失敗しました')
      }

      const json: unknown = await res.json()

      if (
        !json ||
        typeof json !== 'object' ||
        typeof (json as { room_id?: unknown }).room_id !== 'string'
      ) {
        throw new Error('チャットルームが取得できません')
      }

      const roomId = (json as { room_id: string }).room_id
      router.push(`/admin/chat/${encodeURIComponent(roomId)}`)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '不明なエラー')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={openChat}
        disabled={loading}
        className="rounded bg-blue-600 px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        {loading ? '準備中…' : 'この予約のチャットを開く'}
      </button>

      {error && <div className="text-sm text-red-600">{error}</div>}
    </div>
  )
}
