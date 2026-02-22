'use client'

export default function InstantHimeToggle({
  value,
  onChange,
}: {
  value: boolean | null
  onChange: (v: boolean | null) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => onChange(true)}
        className={`px-2 py-1 text-xs rounded border ${
          value === true
            ? 'bg-green-600 text-white'
            : 'bg-white'
        }`}
      >
        ON
      </button>
      <button
        onClick={() => onChange(false)}
        className={`px-2 py-1 text-xs rounded border ${
          value === false
            ? 'bg-gray-600 text-white'
            : 'bg-white'
        }`}
      >
        OFF
      </button>
      <button
        onClick={() => onChange(null)}
        className={`px-2 py-1 text-xs rounded border ${
          value === null
            ? 'bg-blue-600 text-white'
            : 'bg-white'
        }`}
      >
        自動
      </button>
    </div>
  )
}
