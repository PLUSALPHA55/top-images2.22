'use client'

import Link from 'next/link'
import { useCustomerReservations } from '@/hooks/admin/customers/useCustomerReservations'
import type { CustomerReservation } from '@/hooks/admin/customers/useCustomerReservations'

type Props = {
  customerId: string
  shopId: string
}

/**
 * UTC保存 → JST表示
 * 表示用ヘルパー（このファイル内で完結）
 */
function formatJst(iso: string): string {
  const d = new Date(iso)
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Tokyo',
  }).format(d)
}

/**
 * 予約ステータス表示（表示専用）
 * ロジック・enum変更なし / 色分けのみ
 */
function StatusBadge({ status }: { status: string }) {
  const color =
    status === 'confirmed'
      ? 'bg-green-50 text-green-700 border-green-200'
      : status === 'canceled'
      ? 'bg-red-50 text-red-700 border-red-200'
      : status === 'done'
      ? 'bg-gray-100 text-gray-700 border-gray-200'
      : 'bg-gray-50 text-gray-600 border-gray-200'

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs ${color}`}
    >
      {status}
    </span>
  )
}

function Row({ r }: { r: CustomerReservation }) {
  return (
    <tr className="border-b last:border-b-0">
      <td className="px-3 py-2 whitespace-nowrap">
        {formatJst(r.start_at)}
      </td>
      <td className="px-3 py-2 whitespace-nowrap">
        {formatJst(r.end_at)}
      </td>
      <td className="px-3 py-2">
        <StatusBadge status={r.status} />
      </td>
      <td className="px-3 py-2">
        {r.girl_name ?? '—'}
      </td>
      <td className="px-3 py-2">
        {r.course_name ?? '—'}
      </td>
      <td className="px-3 py-2 text-right">
        {typeof r.price === 'number' ? r.price.toLocaleString() : '—'}
      </td>
      <td className="px-3 py-2 text-right">
        <Link
          className="text-blue-600 hover:underline"
          href={`/admin/reservations/${encodeURIComponent(
            r.reservation_id
          )}`}
        >
          予約詳細
        </Link>
      </td>
    </tr>
  )
}

export default function CustomerDetailClient({
  customerId,
  shopId,
}: Props) {
  const result = useCustomerReservations({ customerId, shopId })

  return (
    <div className="p-4 space-y-4">
      {/* ヘッダー */}
      <div className="flex items-baseline justify-between">
        <h1 className="text-lg font-semibold">顧客詳細</h1>
        <div className="text-xs text-gray-500">
          customerId: {customerId}
        </div>
      </div>

      {/* 予約履歴 */}
      <section className="rounded-lg border bg-white">
        <div className="px-4 py-3 border-b">
          <h2 className="text-sm font-semibold">予約履歴</h2>
        </div>

        {/* loading */}
        {result.status === 'loading' && (
          <div className="p-4 text-sm text-gray-600">
            読み込み中...
          </div>
        )}

        {/* error */}
        {result.status === 'error' && (
          <div className="p-4 text-sm text-red-600">
            取得エラー: {result.message}
          </div>
        )}

        {/* empty */}
        {result.status === 'ok' && result.items.length === 0 && (
          <div className="p-4 text-sm text-gray-600">
            予約履歴はありません
          </div>
        )}

        {/* table */}
        {result.status === 'ok' && result.items.length > 0 && (
          <div className="overflow-x-auto">
            <table
              className="min-w-full text-sm"
              aria-label="顧客の予約履歴"
            >
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="px-3 py-2 text-left font-medium">
                    開始
                  </th>
                  <th className="px-3 py-2 text-left font-medium">
                    終了
                  </th>
                  <th className="px-3 py-2 text-left font-medium">
                    状態
                  </th>
                  <th className="px-3 py-2 text-left font-medium">
                    キャスト
                  </th>
                  <th className="px-3 py-2 text-left font-medium">
                    コース
                  </th>
                  <th className="px-3 py-2 text-right font-medium">
                    料金
                  </th>
                  <th className="px-3 py-2 text-right font-medium">
                    {/* 操作 */}
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((r) => (
                  <Row key={r.reservation_id} r={r} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
