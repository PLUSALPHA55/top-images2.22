'use client'

import { useEffect, useState } from 'react'

type Props = {
  shopId?: string
}

export default function InstantHimeCountBadge({ shopId }: Props) {
  const [count, setCount] = useState<number>(0)

  useEffect(() => {
    if (!shopId) {
      setCount(0)
      return
    }

    const fetchCount = async () => {
      try {
        const res = await fetch(
          `/api/admin/instant-hime?shop_id=${shopId}`,
          { cache: 'no-store' }
        )
        if (!res.ok) return

        const json = await res.json()
        const instantCount =
          json.items?.filter((i: any) => i.status === 'instant').length ?? 0

        setCount(instantCount)
      } catch {
        setCount(0)
      }
    }

    fetchCount()
    const timer = setInterval(fetchCount, 30000) // 30秒更新

    return () => clearInterval(timer)
  }, [shopId])

  // 0人の時は非表示（UX）
  if (count <= 0) return null

  return (
    <span className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-green-600 px-2 py-0.5 text-xs font-bold text-white">
      {count}
    </span>
  )
}
