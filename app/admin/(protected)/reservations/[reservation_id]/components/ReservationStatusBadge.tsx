'use client'

type Props = {
  status: string | null
}

export default function ReservationStatusBadge({ status }: Props) {
  const s = status ?? 'pending'

  const config = {
    pending: 'bg-gray-100 text-gray-700',
    confirmed: 'bg-blue-100 text-blue-700',
    completed: 'bg-green-100 text-green-700',
    canceled: 'bg-red-100 text-red-700',
  } as Record<string, string>

  return (
    <span
      className={`px-2 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${
        config[s] ?? config.pending
      }`}
    >
      {s}
    </span>
  )
}
