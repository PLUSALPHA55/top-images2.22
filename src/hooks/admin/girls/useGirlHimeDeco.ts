'use client'

import { useCallback, useEffect, useState } from 'react'

/* =========================
   公開型（凍結）
   ========================= */
export type HimeDecoState = {
  enabled: boolean
  url: string | null
}

/* =========================
   Hook
   ========================= */
export function useGirlHimeDeco(girlId: string | null) {
  const [data, setData] = useState<HimeDecoState | null>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  /* =========================
     状態取得（GET）
     ========================= */
  const fetchState = useCallback(async () => {
    if (!girlId) {
      setData(null)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const res = await fetch(
        `/api/admin/girls/${girlId}/hime-deco`,
        { cache: 'no-store' }
      )

      if (!res.ok) {
        throw new Error('fetch_failed')
      }

      const json = await res.json()

      setData({
        enabled: Boolean(json.enabled),
        url: json.url ?? null,
      })
    } catch {
      setError('failed_to_load')
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [girlId])

  /* =========================
     有効化
     ========================= */
  const enable = useCallback(async () => {
    if (!girlId) return

    setLoading(true)
    setError(null)

    try {
      const res = await fetch(
        `/api/admin/girls/${girlId}/hime-deco/enable`,
        { method: 'POST' }
      )

      if (!res.ok) {
        throw new Error('enable_failed')
      }

      await fetchState()
    } catch {
      setError('failed_to_enable')
    } finally {
      setLoading(false)
    }
  }, [girlId, fetchState])

  /* =========================
     無効化
     ========================= */
  const disable = useCallback(async () => {
    if (!girlId) return

    setLoading(true)
    setError(null)

    try {
      const res = await fetch(
        `/api/admin/girls/${girlId}/hime-deco/disable`,
        { method: 'POST' }
      )

      if (!res.ok) {
        throw new Error('disable_failed')
      }

      await fetchState()
    } catch {
      setError('failed_to_disable')
    } finally {
      setLoading(false)
    }
  }, [girlId, fetchState])

  /* =========================
     初回取得
     ========================= */
  useEffect(() => {
    fetchState()
  }, [fetchState])

  return {
    data,        // HimeDecoState | null
    loading,     // boolean
    error,       // string | null
    enable,      // () => Promise<void>
    disable,     // () => Promise<void>
    refetch: fetchState,
  }
}
