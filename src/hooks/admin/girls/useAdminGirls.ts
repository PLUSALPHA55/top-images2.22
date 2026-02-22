'use client'

import { useEffect, useState } from 'react'
import type { AdminGirl } from '@/types/admin/girls'

type Result =
  | { loading: true }
  | { loading: false; ok: true; data: AdminGirl[] }
  | { loading: false; ok: false; error: string }

export function useAdminGirls(): Result {
  const [result, setResult] = useState<Result>({ loading: true })

  useEffect(() => {
    let cancelled = false

    const fetchGirls = async () => {
      try {
        const res = await fetch('/api/admin/girls', { cache: 'no-store' })
        const json = await res.json()

        if (!res.ok || json.ok !== true) {
          if (!cancelled) {
            setResult({
              loading: false,
              ok: false,
              error: json?.error ?? 'failed_to_fetch',
            })
          }
          return
        }

        if (!cancelled) {
          setResult({
            loading: false,
            ok: true,
            data: json.data ?? [],
          })
        }
      } catch {
        if (!cancelled) {
          setResult({
            loading: false,
            ok: false,
            error: 'network_error',
          })
        }
      }
    }

    fetchGirls()
    return () => {
      cancelled = true
    }
  }, [])

  return result
}
