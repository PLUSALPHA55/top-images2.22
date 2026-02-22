// app/admin/(protected)/courses-options/hooks/useExtensions.ts
'use client'

import { useEffect, useCallback, useState } from 'react'

export type Extension = {
  id: string
  shop_id: string
  name: string
  duration_minutes: number | null
  price: number | null
  sort_order: number | null
  is_active: boolean
}
console.log("useExtensions mounted")

function normalizeArray(payload: unknown): Extension[] {
  if (Array.isArray(payload)) return payload as Extension[]
  if (payload && typeof payload === 'object' && 'data' in payload) {
    const v = (payload as any).data
    if (Array.isArray(v)) return v as Extension[]
  }
  return []
}

export function useExtensions() {
  const [extensions, setExtensions] = useState<Extension[]>([])
  const [loading, setLoading] = useState(true)

  const fetchExtensions = useCallback(async () => {
    const res = await fetch('/api/admin/extensions', { cache: 'no-store' })
    const json = await res.json()
    setExtensions(normalizeArray(json))
  }, [])

  useEffect(() => {
    fetchExtensions()
      .catch((err) => console.error('Failed to fetch extensions:', err))
      .finally(() => setLoading(false))
  }, [fetchExtensions])

  const saveExtension = useCallback(
    async (extension: Partial<Extension>) => {
      const res = await fetch('/api/admin/extensions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(extension),
      })
      if (!res.ok) throw new Error('Failed to save extension')
      await fetchExtensions()
    },
    [fetchExtensions]
  )

  const reorderExtensions = useCallback(
    async (items: Array<{ id: string; sort_order: number }>) => {
      const res = await fetch('/api/admin/extensions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      })
      if (!res.ok) throw new Error('Failed to reorder extensions')
      await fetchExtensions()
    },
    [fetchExtensions]
  )

  const deleteExtension = useCallback(
    async (id: string) => {
      const res = await fetch('/api/admin/extensions', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (!res.ok) throw new Error('Failed to delete extension')
      await fetchExtensions()
    },
    [fetchExtensions]
  )

  return {
    extensions,
    setExtensions,
    fetchExtensions,
    saveExtension,
    reorderExtensions,
    deleteExtension,
    loading,
  }
}