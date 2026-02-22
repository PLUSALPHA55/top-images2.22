'use client'

import { useEffect, useState, useCallback } from 'react'

export type InstantCast = {
  girl_id: string
  name: string
  image_url: string | null
  shift_start: string
  shift_end: string
  instant_comment: string | null
  instant_status: 'available' | 'next' | 'closed'
  next_time: string | null
}

export function useAdminInstant() {
  const [result, setResult] = useState<InstantCast[] | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    const res = await fetch('/api/admin/instant', {
      credentials: 'include',
      cache: 'no-store',
    })
    if (!res.ok) return
    const data = await res.json()
    setResult(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchData()
    const id = setInterval(fetchData, 30000)
    return () => clearInterval(id)
  }, [fetchData])

  return { result, loading, refetch: fetchData }
}
