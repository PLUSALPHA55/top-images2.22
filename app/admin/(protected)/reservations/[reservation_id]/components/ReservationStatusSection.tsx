'use client'

import { useState, useTransition, useEffect } from 'react'
import { updateReservationStatusAction } from '../../actions'


type Props = {
  reservationId: string
  // DBの status が null の可能性を許容し、設計の柔軟性を保つ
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
  // 🟢 正解：null を吸収し、安全な初期ステータスをセット
  const [status, setStatus] = useState(currentStatus ?? 'pending')
  const [reason, setReason] = useState('')
  const [isPending, startTransition] = useTransition()

  // 外部からの currentStatus 変更（再検証後など）に同期させる
  useEffect(() => {
    if (currentStatus) {
      setStatus(currentStatus)
    }
  }, [currentStatus])

  const isCancel = status === 'canceled'
  
  // バリデーション：
  // 1. 更新中ではない
  // 2. ステータスが元から変更されている
  // 3. キャンセルの場合は理由が入力されている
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
        // 必要に応じて成功通知などを入れる
      } catch (error) {
        console.error('[STATUS_UPDATE_ERROR]:', error)
      }
    })
  }

  return (
    <section className="bg-white p-4 rounded border space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">
          ステータス管理
        </h3>
        {isPending && (
          <span className="text-xs text-blue-600 animate-pulse font-medium">
            サーバー通信中...
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        {STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setStatus(opt.value)}
            disabled={isPending}
            className={`px-3 py-2 rounded border text-sm font-medium transition-all
              ${
                status === opt.value
                  ? 'bg-black text-white border-black shadow-sm'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 active:bg-gray-100'
              } ${isPending ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* キャンセル選択時のみ理由入力欄を表示 */}
      {isCancel && (
        <div className="space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
          <label className="text-xs font-bold text-red-600">
            キャンセル理由（必須）
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full border border-red-200 rounded p-3 text-sm focus:ring-1 focus:ring-red-400 outline-none transition"
            rows={2}
            placeholder="例：体調不良による日程変更のため"
          />
        </div>
      )}

      <div className="flex justify-end pt-2">
        <button
          type="button"
          disabled={isDisabled}
          onClick={handleSubmit}
          className={`px-6 py-2 rounded text-sm font-bold transition-all shadow-sm
            ${
              isDisabled
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                : 'bg-blue-600 text-white hover:bg-blue-700 active:transform active:scale-95'
            }`}
        >
          {isPending ? '保存中...' : 'この内容で更新する'}
        </button>
      </div>
    </section>
  )
}