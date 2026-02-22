'use client'

import { useState, useMemo } from 'react'
import { useAdminInstant } from './hooks/useAdminInstant'
import { formatReservationTime } from '@/lib/formatters/formatReservationTime'

type InstantStatus = 'available' | 'next' | 'closed'

type InstantCast = {
  girl_id: string
  name: string
  image_url: string | null
  shift_start: string
  shift_end: string
  instant_status: InstantStatus
  next_time: string | null
  instant_comment: string | null
}

export default function AdminInstantPage() {
  const { result, loading, refetch } = useAdminInstant()

  /* =========================
     並び替え（フックは上に固定）
  ========================= */
 const sorted = useMemo(() => {
  if (!result) return []

  const order: Record<InstantStatus, number> = {
    available: 0,
    next: 1,
    closed: 2,
  }

  return [...result].sort((a, b) => {
    // ① ステータス優先
    const groupDiff =
      order[a.instant_status] - order[b.instant_status]
    if (groupDiff !== 0) return groupDiff

    // ② next 同士は next_time 早い順
    if (a.instant_status === 'next' && b.instant_status === 'next') {
      const aTime = a.next_time ?? '99:99'
      const bTime = b.next_time ?? '99:99'
      if (aTime !== bTime) return aTime.localeCompare(bTime)
    }

    // ③ 同グループ内はシフト開始が早い順
    return new Date(a.shift_start).getTime() -
           new Date(b.shift_start).getTime()
  })
}, [result])



  if (loading) return <div className="p-6">読み込み中...</div>
  if (!result) return <div className="p-6 text-red-500">取得失敗</div>

  return (
    <div className="p-6">

      <div className="text-xs text-gray-500 mb-4">
        🔁 30秒ごとに自動更新中
      </div>

      <div className="
        grid
        grid-cols-2
        md:grid-cols-3
        lg:grid-cols-4
        xl:grid-cols-6
        gap-4
      ">
        {sorted.map((cast: InstantCast) => (
          <InstantCard
            key={cast.girl_id}
            cast={cast}
            onSaved={refetch}
          />
        ))}
      </div>
    </div>
  )
}

/* =========================
   カード
========================= */
function InstantCard({
  cast,
  onSaved,
}: {
  cast: InstantCast
  onSaved: () => void
}) {
  const [comment, setComment] = useState(cast.instant_comment ?? '')
  const [saving, setSaving] = useState(false)

  

  const save = async () => {
    try {
      setSaving(true)
      await fetch('/api/admin/instant/comment', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          girl_id: cast.girl_id,
          comment,
        }),
      })
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  const statusStyle =
    cast.instant_status === 'available'
      ? 'bg-green-500 text-white'
      : cast.instant_status === 'next'
      ? 'bg-yellow-400 text-black'
      : 'bg-gray-300 text-gray-700'

  const statusLabel =
    cast.instant_status === 'available'
      ? '今すぐ案内可'
      : cast.instant_status === 'next'
      ? `次回 ${cast.next_time ?? ''}〜`
      : '受付終了'

  return (
    <div className="
      bg-white
      rounded-lg
      shadow-sm
      hover:shadow-md
      transition
      overflow-hidden
      border
    ">

      <div className="relative w-full aspect-[3/4] bg-gray-100">

        {cast.image_url ? (
          <img
            src={cast.image_url}
            alt={cast.name}
            className={`
              w-full h-full object-cover
              ${cast.instant_status === 'closed' ? 'grayscale' : ''}
            `}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-xs">
            No Image
          </div>
        )}

        <div className={`
          absolute
          top-2
          left-2
          text-[10px]
          px-2
          py-1
          rounded
          font-semibold
          ${statusStyle}
        `}>
          {statusLabel}
        </div>
      </div>

      <div className="p-2 space-y-1">

        <div className="font-semibold text-xs truncate">
          {cast.name}
        </div>

        <div className="text-[11px] text-gray-500">
  {cast.shift_start}〜{cast.shift_end}
</div>

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="
            w-full
            border
            rounded
            p-1
            text-[11px]
            resize-none
            focus:ring-1
            focus:ring-black
          "
          rows={2}
        />

        <button
          onClick={save}
          disabled={saving}
          className="
            w-full
            bg-black
            text-white
            py-1
            rounded
            text-[11px]
            disabled:opacity-50
            hover:bg-gray-900
            transition
          "
        >
          {saving ? '保存中...' : '保存'}
        </button>

      </div>
    </div>
  )
}
