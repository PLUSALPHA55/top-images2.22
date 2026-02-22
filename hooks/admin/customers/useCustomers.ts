'use client'

import { useEffect, useState } from 'react'
import { useAdminShop } from '../../../components/admin/AdminShopProvider'

/* =========================
   型定義
   ========================= */

type Customer = {
  id: string
  name: string | null
  phone: string | null
  total_reservations: number
  last_reserved_at: string | null
  is_booking_blocked: boolean
  has_memo: boolean
}

type Params = {
  q?: string
  onlyNg?: boolean
  sort?: 'last_reserved_at_desc' | 'last_reserved_at_asc' | 'total_reservations_desc'
}

type Result =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'success'; data: Customer[] }

/* =========================
   hook
   ========================= */

export function useCustomers(params: Params = {}): Result {
  const { shopId } = useAdminShop()

  const [result, setResult] = useState<Result>({ status: 'loading' })

  useEffect(() => {
    let aborted = false

    const fetcher = async () => {
      try {
        setResult({ status: 'loading' })

        const qs = new URLSearchParams()

        // 🔑 必須
        qs.set('shop_id', shopId)

        if (params.q) qs.set('q', params.q)
        if (params.onlyNg) qs.set('only_ng', 'true')
        if (params.sort) qs.set('sort', params.sort)

        const res = await fetch(`/api/admin/customers?${qs.toString()}`, {
          cache: 'no-store',
        })

        const json = await res.json()

        if (!res.ok) {
          throw new Error(json.error ?? 'failed to fetch customers')
        }

        if (!aborted) {
          setResult({
            status: 'success',
            data: json.items ?? [],
          })
        }
      } catch (e) {
        if (!aborted) {
          setResult({
            status: 'error',
            error: e instanceof Error ? e.message : 'unknown error',
          })
        }
      }
    }

    fetcher()

    return () => {
      aborted = true
    }
  }, [shopId, params.q, params.onlyNg, params.sort])

  return result
}
