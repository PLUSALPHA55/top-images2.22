'use client'

import { useState, useTransition, useEffect } from 'react'
import { updateReservationStatusAction } from '../../actions'

type Props = {
  reservationId: string
  // DBの status が null の可能性を許容
  currentStatus: string | null
}

const STATUS_OPTIONS = [
  { value: 'pending', label: '仮予約' },
  { value: 'confirmed', label: '確定' },
  { value: 'completed', label: '完了' },
  { value: 'canceled', label: 'キャンセル' },
]

export default function ReservationStatusSection({
  reservationId,
  currentStatus,
}: Props) {
  const [status, setStatus] = useState(currentStatus ?? 'pending')
  const [reason, setReason] = useState('')
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (currentStatus) {
      setStatus(currentStatus)
    }
  }, [currentStatus])

  const isCancel = status === 'canceled'
  
  const isDisabled =
    isPending ||
    status === currentStatus ||
    (isCancel && reason.trim() === '')

  const handleSubmit = () => {
    if (isDisabled) return

    const formData = new FormData()
    formData.append('reservationId', reservationId)
    formData.append('status', status)
    if (isCancel) {
      formData.append('reason', reason)
    }

    startTransition(async () => {
      try {
        await updateReservationStatusAction(formData)
        alert('ステータスを更新しました')
      } catch (error) {
        console.error('[STATUS_UPDATE_ERROR]:', error)
        alert('更新に失敗しました')
      }
    })
  }

  return (
    <section className="bg-white p-6 rounded-2xl border space-y-6">
      <div className="flex items-center justify-between border-b pb-4">
        <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
          ステータス管理
        </h3>
        {isPending && (
          <span className="text-[10px] text-blue-600 animate-pulse font-bold">
            サーバー通信中...
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setStatus(opt.value)}
            disabled={isPending}
            className={`px-4 py-2 rounded-xl border-2 text-xs font-bold transition-all
              ${
                status === opt.value
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                  : 'bg-slate-50 text-slate-500 border-transparent hover:bg-slate-100'
              } ${isPending ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {isCancel && (
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-rose-500 uppercase">
            キャンセル理由（必須）
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full border-2 border-rose-50 bg-rose-50/30 rounded-xl p-3 text-xs font-bold outline-none focus:border-rose-100 transition"
            rows={2}
            placeholder="例：体調不良による日程変更のため"
          />
        </div>
      )}

      <button
        type="button"
        disabled={isDisabled}
        onClick={handleSubmit}
        className={`w-full py-3 rounded-xl text-xs font-black transition-all shadow-lg
          ${
            isDisabled
              ? 'bg-slate-100 text-slate-300 shadow-none'
              : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-100 active:scale-95'
          }`}
      >
        {isPending ? '保存中...' : 'ステータスを更新する'}
      </button>
    </section>
  )
}