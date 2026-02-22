'use client'

import { useMemo } from 'react'
import type {
  Customer,
  CustomerStats,
  Reservation,
} from '../types'

type Props = {
  reservation: Reservation
  customer: Customer | null
  stats: CustomerStats | null
  ngGirls?: { id: string; name: string }[] // API整形に合わせて最低限
}

function formatYen(n: number) {
  try {
    return new Intl.NumberFormat('ja-JP').format(n)
  } catch {
    return String(n)
  }
}

function safeText(v: unknown) {
  if (v === null || v === undefined) return '—'
  const s = String(v).trim()
  return s.length ? s : '—'
}

export default function CustomerSummaryCard({
  reservation,
  customer,
  stats,
  ngGirls = [],
}: Props) {
  const isGuest = !customer

  const view = useMemo(() => {
    const visitCount = stats?.visit_count ?? 0
    const cancelCount = stats?.cancel_count ?? 0
    const noShowCount = stats?.no_show_count ?? 0
    const totalSpent = stats?.total_spent ?? 0
    const avgSpent = stats?.avg_spent ?? 0
    const ltv = stats?.ltv ?? totalSpent

    const hasNoShow = noShowCount >= 1
    const manyCancels = cancelCount >= 3

    return {
      visitCount,
      cancelCount,
      noShowCount,
      totalSpent,
      avgSpent,
      ltv,
      hasNoShow,
      manyCancels,
    }
  }, [stats])

  const bookingSource =
    // @ts-expect-error: 将来カラム追加/互換のため（UI表示だけ）
    (reservation?.booking_source as string | undefined) ?? undefined

  return (
    <section className="rounded-xl border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">顧客サマリー</h2>
          <p className="mt-1 text-sm text-gray-500">
            予約詳細の判断に必要な情報（基本/統計/NG）をまとめて表示
          </p>
        </div>

        {/* 警告バッジ */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {view.hasNoShow && (
            <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">
              無断あり
            </span>
          )}
          {view.manyCancels && (
            <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-white">
              キャンセル多め
            </span>
          )}
          {!view.hasNoShow && !view.manyCancels && (
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
              注意なし
            </span>
          )}
        </div>
      </div>

      {/* 基本情報 */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-lg border bg-gray-50 p-3">
          <div className="text-xs font-medium text-gray-500">会員ID</div>
          <div className="mt-1 text-sm font-semibold">
            {isGuest ? 'ゲスト（未登録）' : safeText(customer.member_no)}
          </div>
        </div>

        <div className="rounded-lg border bg-gray-50 p-3">
          <div className="text-xs font-medium text-gray-500">名前</div>
          <div className="mt-1 text-sm font-semibold">
            {isGuest ? '—' : safeText(customer.name)}
          </div>
        </div>

        <div className="rounded-lg border bg-gray-50 p-3">
          <div className="text-xs font-medium text-gray-500">電話</div>
          <div className="mt-1 text-sm font-semibold">
            {isGuest ? '—' : safeText(customer.phone)}
          </div>
        </div>

        <div className="rounded-lg border bg-gray-50 p-3">
          <div className="text-xs font-medium text-gray-500">メール</div>
          <div className="mt-1 text-sm font-semibold">
            {isGuest ? '—' : safeText(customer.email)}
          </div>
        </div>

        <div className="rounded-lg border bg-gray-50 p-3 md:col-span-2">
          <div className="text-xs font-medium text-gray-500">予約経由</div>
          <div className="mt-1 text-sm font-semibold">
            {safeText(bookingSource)}
            <span className="ml-2 text-xs font-normal text-gray-500">
              （未対応なら “—” でOK）
            </span>
          </div>
        </div>
      </div>

      {/* 統計 + 価値指標 */}
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-6">
        <div className="rounded-lg border p-3">
          <div className="text-xs text-gray-500">来店</div>
          <div className="mt-1 text-lg font-semibold">{view.visitCount}</div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-gray-500">キャンセル</div>
          <div className="mt-1 text-lg font-semibold">{view.cancelCount}</div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-gray-500">無断</div>
          <div className="mt-1 text-lg font-semibold">{view.noShowCount}</div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-gray-500">平均単価</div>
          <div className="mt-1 text-lg font-semibold">
            ¥{formatYen(view.avgSpent)}
          </div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-gray-500">累計</div>
          <div className="mt-1 text-lg font-semibold">
            ¥{formatYen(view.totalSpent)}
          </div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-gray-500">LTV</div>
          <div className="mt-1 text-lg font-semibold">
            ¥{formatYen(view.ltv)}
          </div>
        </div>
      </div>

      {/* NGキャスト */}
      <div className="mt-4 rounded-lg border bg-gray-50 p-3">
        <div className="text-xs font-medium text-gray-500">NGキャスト</div>
        <div className="mt-1 text-sm font-semibold">
          {ngGirls.length === 0
            ? 'NGなし'
            : ngGirls.map((g) => g.name).filter(Boolean).join(' / ')}
        </div>
        <p className="mt-1 text-xs text-gray-500">
          （表示だけ。NGの追加/削除は customers版の後工程でOK）
        </p>
      </div>
    </section>
  )
}
