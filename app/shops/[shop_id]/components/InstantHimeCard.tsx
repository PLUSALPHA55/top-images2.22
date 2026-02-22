'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type InstantResponse = {
  girl_id: string
  girl_name: string
  shop_id: string
  status: 'instant' | 'next' | 'closed' | 'off'
  next_at: string | null
}

type Props = {
  girlId: string
  shopId: string
}

export default function InstantHimeCard({ girlId, shopId }: Props) {
  const router = useRouter()
  const [data, setData] = useState<InstantResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const res = await fetch(
          `/api/admin/instant-hime?girl_id=${girlId}&shop_id=${shopId}`,
          { cache: 'no-store' }
        )
        if (!res.ok) return
        const json = (await res.json()) as InstantResponse
        if (!cancelled) setData(json)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [girlId, shopId])

  if (loading) {
    return (
      <div className="rounded-xl border border-gray-200 p-4 text-center text-gray-400">
        読み込み中…
      </div>
    )
  }

  if (!data || data.status === 'off') return null

  const handleClick = () => {
    if (data.status === 'instant') {
      router.push(`/shops/${shopId}`)
    }
  }

  return (
    <div
      onClick={handleClick}
      className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm cursor-pointer"
    >
      <div className="text-sm font-bold">{data.girl_name}</div>

      {data.status === 'instant' && (
        <div className="mt-2 text-green-600 font-bold">
          今すぐ案内可
        </div>
      )}

      {data.status === 'next' && data.next_at && (
        <div className="mt-2 text-blue-600 font-bold">
          次回 {data.next_at}〜
        </div>
      )}

      {data.status === 'closed' && (
        <div className="mt-2 text-gray-400">
          本日受付終了
        </div>
      )}
    </div>
  )
}