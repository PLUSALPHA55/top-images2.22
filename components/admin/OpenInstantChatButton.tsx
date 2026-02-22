'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { INSTANT_STATUS, type InstantStatus } from '@/types/instant'

type Props = {
  girlId: string
  shopId: string
  status: InstantStatus
  disabled?: boolean
}

export default function OpenInstantChatButton({
  girlId,
  shopId,
  status,
  disabled = false,
}: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const isDisabled =
    disabled ||
    status === INSTANT_STATUS.OFF ||
    status === INSTANT_STATUS.CLOSED

  const handleClick = async () => {
    if (isDisabled || loading) return

    setLoading(true)
    try {
      const res = await fetch('/api/admin/chat/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          girl_id: girlId,
          shop_id: shopId,
          source: 'instant_hime', // ログ用（将来使える）
        }),
      })

      if (!res.ok) {
        throw new Error('failed to open chat')
      }

      const json: { room_id: string } = await res.json()
      router.push(`/admin/chat/${json.room_id}`)
    } catch (e) {
      console.error('[open instant chat]', e)
      alert('チャットを開始できませんでした')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={handleClick}
      disabled={isDisabled}
      className={[
        'w-full rounded px-3 py-2 text-sm font-semibold',
        isDisabled
          ? 'cursor-not-allowed bg-gray-300 text-gray-500'
          : 'bg-red-600 text-white hover:bg-red-700',
      ].join(' ')}
    >
      {loading ? '接続中…' : '今すぐチャット'}
    </button>
  )
}
