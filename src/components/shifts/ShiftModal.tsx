'use client'

type Props = {
  open: boolean
  onClose: () => void
  girlId: string
  girlName: string
  dateYmd: string
  defaultStart?: string
  defaultEnd?: string
}

export default function ShiftModal({
  open,
  onClose,
  girlName,
  dateYmd,
  defaultStart,
  defaultEnd,
}: Props) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-[360px] rounded bg-white p-4 shadow">
        <div className="mb-2 text-sm font-medium">
          {girlName} / {dateYmd}
        </div>

        <div className="mb-3 flex gap-2">
          <input
            type="time"
            defaultValue={defaultStart}
            className="w-full rounded border px-2 py-1"
          />
          <input
            type="time"
            defaultValue={defaultEnd}
            className="w-full rounded border px-2 py-1"
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded border px-3 py-1 text-sm"
          >
            キャンセル
          </button>
          <button
            onClick={onClose}
            className="rounded bg-black px-3 py-1 text-sm text-white"
          >
            保存（仮）
          </button>
        </div>
      </div>
    </div>
  )
}
