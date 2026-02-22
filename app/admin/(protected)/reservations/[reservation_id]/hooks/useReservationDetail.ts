'use client'

import { useEffect, useState } from 'react'
import type { ReservationDetailResponse } from '../types'

export function useReservationDetail(reservationId: string) {
  const [data, setData] = useState<ReservationDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // IDがない、または不正な場合はフェッチしない
    if (!reservationId || reservationId === 'undefined') return

    const fetcher = async () => {
      setLoading(true)
      try {
        const res = await fetch(
          `/api/admin/reservations/${reservationId}`,
          {
            cache: 'no-store',
            credentials: 'include',
          }
        )

        if (!res.ok) {
          const text = await res.text()
          console.error('[API ERROR]', res.status, text)
          throw new Error(`API ${res.status}: ${text}`)
        }

        // 📝 旧仕様 (start_at / end_at) を含む可能性があるため any で受ける
        const json = (await res.json()) as any

        // 🔥 キーの互換性確保（台帳改訂：start_time / end_time へのマッピング）
        if (json?.reservation) {
          // start_time が存在しない、または null の場合に古いキー start_at から補完
          json.reservation.start_time =
            json.reservation.start_time ?? json.reservation.start_at

          // end_time が存在しない、または null の場合に古いキー end_at から補完
          json.reservation.end_time =
            json.reservation.end_time ?? json.reservation.end_at
        }

        // 拡張された ReservationDetailResponse 型としてセット
        setData(json as ReservationDetailResponse)
      } catch (e) {
        console.error('[useReservationDetail]', e)
        setError(
          e instanceof Error ? e.message : 'failed to load reservation'
        )
      } finally {
        setLoading(false)
      }
    }

    fetcher()
  }, [reservationId])

  return { data, loading, error }
}