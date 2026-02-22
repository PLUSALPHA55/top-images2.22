'use client'

import { useEffect, useState } from 'react'

export function useInstantHimeCount(shopId?: string) {
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!shopId) return

    const fetchCount = async () => {
      try {
        const res = await fetch(
          `/api/admin/instant-hime?shop_id=${shopId}`,
          { cache: 'no-store' }
        )
        if (!res.ok) return

        const json = await res.json()

        const instantCount =
          json.items?.filter(
            (item: any) => item.status === 'instant'
          ).length ?? 0

        setCount(instantCount)
      } finally {
        setLoading(false)
      }
    }

    fetchCount()
  }, [shopId])

  return { count, loading }
}
