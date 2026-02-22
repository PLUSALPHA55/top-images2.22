'use client'

import type { NominationFee } from '../hooks/useNominationFees'

type Props = {
  fee: NominationFee
  onChange: (fee: NominationFee) => void
  onDeactivate: (id: string) => void
}

export default function NominationFeeRow({ fee, onChange, onDeactivate }: Props) {
  return (
    <div className="flex items-center gap-4 py-3 border-b border-gray-100 last:border-none group">
      {/* display_name */}
      <input
        className="w-40 border rounded px-2 py-1.5 text-sm focus:ring-1 focus:ring-black outline-none transition-all"
        value={fee.display_name ?? ''}
        placeholder="表示名"
        onChange={(e) =>
          onChange({
            ...fee,
            display_name: e.target.value,
          })
        }
      />

      {/* price */}
      <div className="flex items-center gap-2">
        <span className="text-gray-400 text-sm">¥</span>
        <input
          type="number"
          className="w-32 border rounded px-2 py-1.5 text-sm font-mono focus:ring-1 focus:ring-black outline-none transition-all"
          value={fee.price ?? 0}
          onChange={(e) =>
            onChange({
              ...fee,
              price: Number(e.target.value),
            })
          }
        />
      </div>

      <button
        onClick={() => onDeactivate(fee.id)}
        className="ml-auto text-xs text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
      >
        無効化
      </button>
    </div>
  )
}