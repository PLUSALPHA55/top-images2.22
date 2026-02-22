'use client'

import NominationFeeRow from './NominationFeeRow'
import { useNominationFees, type NominationFee } from '../hooks/useNominationFees'

const ORDER: NominationFee['type'][] = ['free', 'nomination', 'main', 'special']

export default function NominationFeesTab() {
  const { fees, setFees, saveNominationFee, loading } = useNominationFees()

  if (loading) {
    return (
      <div className="py-10 text-center">
        <p className="text-sm text-gray-400 animate-pulse">読み込み中...</p>
      </div>
    )
  }

  const activeFees = fees
    .filter((f) => f.is_active)
    .sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type))

  const updateFee = (updated: NominationFee) => {
    setFees((prev) => prev.map((f) => (f.id === updated.id ? updated : f)))
    saveNominationFee(updated).catch((err) => console.error('Update fee failed:', err))
  }

  const deactivateFee = (id: string) => {
    const target = fees.find((f) => f.id === id)
    if (!target) return

    setFees((prev) => prev.filter((f) => f.id !== id))
    saveNominationFee({ id: target.id, is_active: false }).catch((err) =>
      console.error('Deactivate fee failed:', err)
    )
  }

  return (
    <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b">
        <span className="text-sm font-bold text-gray-700">指名料設定</span>
        <span className="ml-2 text-xs text-gray-400">（表示名・金額を店舗ごとに編集できます）</span>
      </div>

      <div className="p-4 space-y-1">
        {activeFees.map((fee) => (
          <NominationFeeRow
            key={fee.id}
            fee={fee}
            onChange={updateFee}
            onDeactivate={deactivateFee}
          />
        ))}
      </div>
    </div>
  )
}