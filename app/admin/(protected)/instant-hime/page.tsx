'use client'

import { useEffect, useState } from 'react'
import OpenChatButton from '@/components/admin/OpenChatButton'
import InstantHimeBadge from '@/components/admin/InstantHimeBadge'
import { INSTANT_STATUS, type InstantStatus } from '@/types/instant'

type InstantHimeRow = {
  girl_id: string
  girl_name: string
  shop_id: string
  status: InstantStatus
  next_at: string | null

  // ✅ 追加
  shift_start?: string | null
  shift_end?: string | null
}

export default function InstantHimePage() {
  const [rows, setRows] = useState<InstantHimeRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const run = async () => {
      try {
        const res = await fetch('/api/admin/instant-hime', { cache: 'no-store' })
        if (!res.ok) return

        const json = await res.json()

        // 既存互換
        const items = Array.isArray(json?.items)
          ? json.items
          : json && typeof json === 'object'
          ? [json]
          : []

        setRows(items)
      } finally {
        setLoading(false)
      }
    }
    run()
  }, [])

  if (loading)
    return <div className="text-sm text-muted-foreground">読み込み中...</div>

  if (rows.length === 0) {
    return (
      <div className="text-sm text-muted-foreground">
        即ヒメ対象はありません
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">即ヒメ</h1>

      <div className="divide-y rounded-md border bg-white">
        {rows.map((row) => (
          <div
            key={row.girl_id}
            className="flex items-center justify-between px-4 py-3"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <div className="font-medium">{row.girl_name}</div>
                <InstantHimeBadge
                  status={row.status}
                  nextAt={row.next_at ?? undefined}
                />
              </div>

              {/* ✅ シフト時間表示（固定） */}
              {row.shift_start && row.shift_end && (
                <div className="text-xs text-neutral-500">
                  {row.shift_start}〜{row.shift_end}
                </div>
              )}
            </div>

            {row.status !== INSTANT_STATUS.OFF && (
              <OpenChatButton
                girlId={row.girl_id}
                shopId={row.shop_id}
                label="即チャット"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}