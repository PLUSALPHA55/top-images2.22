'use client'

import { useEffect, useState } from 'react'

export type ShopOption = {
  id: string
  name: string
  price: number
  sort_order: number
  is_active: boolean
}

export type ShopOptionPayload = Partial<ShopOption> & {
  delete?: boolean
}

export function useOptions() {
  const [options, setOptions] = useState<ShopOption[]>([])
  const [loading, setLoading] = useState(true)

  const fetchOptions = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/options')
      const data = await res.json()
      if (Array.isArray(data)) setOptions(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOptions()
  }, [])

  const saveOption = async (option: ShopOptionPayload) => {
    const res = await fetch('/api/admin/options', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(option),
    })

    if (!res.ok) {
      throw new Error('Failed to save option')
    }

    await fetchOptions()
  }

  return {
    options,
    loading,
    saveOption,
  }
}