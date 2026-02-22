'use client'

import { useEffect, useState, useCallback } from 'react'

export type GirlOptionItem = {
  id: string       // UI側の期待値に合わせる
  name: string
  selected: boolean // UI側の期待値に合わせる
}

export function useGirlOptions(girlId: string) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [initialOptions, setInitialOptions] = useState<GirlOptionItem[]>([])
  const [options, setOptions] = useState<GirlOptionItem[]>([])

  useEffect(() => {
    let mounted = true
    async function fetchAll() {
      setLoading(true)
      try {
        const res = await fetch(`/api/admin/girls/options?girl_id=${encodeURIComponent(girlId)}`)
        if (!res.ok) throw new Error()
        const json = await res.json()

        const shopOptions = Array.isArray(json?.shop_options) ? json.shop_options : []
        const girlOptions = Array.isArray(json?.girl_options) ? json.girl_options : []
        const enabledSet = new Set(girlOptions.map((g: any) => g.option_id))

        const merged: GirlOptionItem[] = shopOptions
          .sort((a: any, b: any) => a.sort_order - b.sort_order)
          .map((o: any) => ({
            id: o.id,
            name: o.name,
            selected: enabledSet.has(o.id),
          }))

        if (!mounted) return
        setInitialOptions(merged)
        setOptions(merged)
      } catch {
        if (mounted) setError('オプション取得失敗')
      } finally {
        if (mounted) setLoading(false)
      }
    }
    if (girlId) fetchAll()
    return () => { mounted = false }
  }, [girlId])

  const toggle = useCallback((id: string) => {
    setOptions((prev) =>
      prev.map((o) => (o.id === id ? { ...o, selected: !o.selected } : o))
    )
  }, [])

  const getPayload = useCallback(() => {
    return options.filter((o) => o.selected).map((o) => o.id)
  }, [options])

  const reset = useCallback(() => setOptions(initialOptions), [initialOptions])

  return { options, loading, error, toggle, getPayload, reset }
}