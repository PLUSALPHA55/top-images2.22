'use client'

type Props = {
  enabled: boolean
  onChange: (v: boolean) => void
}

export default function InstantHimeShopToggle({ enabled, onChange }: Props) {
  return (
    <button
      onClick={() => onChange(!enabled)}
      className={`rounded px-3 py-1.5 text-sm font-semibold transition ${
        enabled
          ? 'bg-green-600 text-white hover:bg-green-700'
          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
      }`}
    >
      即ヒメ {enabled ? 'ON' : 'OFF'}
    </button>
  )
}
