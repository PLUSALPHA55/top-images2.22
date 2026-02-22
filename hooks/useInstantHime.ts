'use client'

import { useEffect, useState } from 'react'
import {
  INSTANT_STATUS,
  type InstantHimeResult,
} from '@/types/instant'

export function useInstantHime(
  girlId?: string,
  shopId?: string
) {
  const [instant, setInstant] =
    useState<InstantHimeResult | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!girlId || !shopId) return

    const run = async () => {
      setLoading(true)
      try {
        const res = await fetch(
          `/api/admin/instant-hime?girl_id=${girlId}&shop_id=${shopId}`,
          { cache: 'no-store' }
        )
        const json = (await res.json()) as InstantHimeResult
        setInstant(json)
      } catch {
        setInstant({
          girl_id: '',
          girl_name: '',
          shop_id: '',
          status: INSTANT_STATUS.OFF,
          next_at: null,
        })
      } finally {
        setLoading(false)
      }
    }

    run()
  }, [girlId, shopId])

  return { instant, loading }
}
