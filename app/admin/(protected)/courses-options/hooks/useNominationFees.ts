'use client'

import { useEffect, useState } from 'react'

/* =========================
   型定義（DB snake_case 準拠）
   ========================= */
export type NominationFee = {
  id: string
  shop_id: string
  type: 'free' | 'nomination' | 'main' | 'special'
  display_name: string
  price: number
  sort_order: number
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export function useNominationFees() {
  const [fees, setFees] = useState<NominationFee[]>([])
  const [loading, setLoading] = useState(true)

  // 一覧取得
  useEffect(() => {
    fetch('/api/admin/nomination-fees')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setFees(data)
      })
      .catch((err) => console.error('Fetch nomination fees error:', err))
      .finally(() => setLoading(false))
  }, [])

  // 保存（新規・更新共通）
  const saveNominationFee = async (
    fee: Partial<NominationFee>
  ): Promise<void> => {
    const res = await fetch('/api/admin/nomination-fees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fee),
    })

    if (!res.ok) {
      throw new Error('保存に失敗しました')
    }

    // 新規作成時のみ再取得
    if (!fee.id) {
      const freshRes = await fetch('/api/admin/nomination-fees')
      const freshData = await freshRes.json()
      setFees(freshData)
    }
  }

  return {
    fees,
    setFees,
    saveNominationFee,
    loading,
  }
}
