'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useCustomers } from '@/hooks/admin/customers/useCustomers'

/* =========================
   UI Components（仮）
   ========================= */
function Loading() {
  return <div className="p-4 text-sm text-gray-500">読み込み中...</div>
}

function ErrorMessage({ message }: { message: string }) {
  return <div className="p-4 text-sm text-red-600">{message}</div>
}

/* =========================
   Page
   ========================= */
export default function AdminCustomersPage() {
  const router = useRouter()

  /* 検索・フィルタ state */
  const [q, setQ] = useState('')
  const [ngOnly, setNgOnly] = useState(false)

  /* Hook */
  const result = useCustomers({
    q,
    onlyNg: ngOnly,
    sort: 'last_reserved_at_desc',
  })

  /* =========================
     状態分岐
     ========================= */
  if (result.status === 'loading') {
    return <Loading />
  }

  if (result.status === 'error') {
    return <ErrorMessage message={result.error} />
  }

  const customers = result.data

  /* =========================
     Render
     ========================= */
  return (
    <div className="p-6 space-y-4">
      {/* =========================
          検索・絞り込み
         ========================= */}
      <div className="flex items-center gap-4">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="名前 / 電話番号で検索"
          className="w-64 rounded border px-3 py-1 text-sm"
        />

        <label className="flex items-center gap-1 text-sm">
          <input
            type="checkbox"
            checked={ngOnly}
            onChange={(e) => setNgOnly(e.target.checked)}
          />
          NGのみ
        </label>
      </div>

      {/* =========================
          一覧テーブル
         ========================= */}
      <div className="overflow-x-auto rounded border">
        <table className="min-w-full border-collapse text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left">顧客名</th>
              <th className="px-3 py-2 text-left">電話</th>
              <th className="px-3 py-2 text-right">利用回数</th>
              <th className="px-3 py-2 text-left">最終利用</th>
              <th className="px-3 py-2 text-center">NG</th>
              <th className="px-3 py-2 text-center"></th>
            </tr>
          </thead>

          <tbody>
            {customers.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-6 text-center text-gray-500"
                >
                  該当する顧客がいません
                </td>
              </tr>
            )}

            {customers.map((c) => (
              <tr
                key={c.id}
                className={c.is_booking_blocked ? 'bg-red-50' : ''}
              >
                <td className="px-3 py-2">
                  {c.name ?? '未入力'}
                </td>

                <td className="px-3 py-2">
                  {c.phone ?? '-'}
                </td>

                <td className="px-3 py-2 text-right">
                  {c.total_reservations}
                </td>

                <td className="px-3 py-2">
                  {c.last_reserved_at
                    ? new Date(c.last_reserved_at).toLocaleDateString()
                    : '-'}
                </td>

                <td className="px-3 py-2 text-center">
                  {c.is_booking_blocked ? '🔴' : '―'}
                </td>

                <td className="px-3 py-2 text-center">
                  <button
                    onClick={() =>
                      router.push(`/admin/customers/${c.id}`)
                    }
                    className="text-blue-600 hover:underline"
                  >
                    詳細
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
