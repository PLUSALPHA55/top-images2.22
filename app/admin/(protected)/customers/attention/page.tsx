'use client'

import { useEffect, useState } from 'react'

type AttentionCustomer = {
  id: string
  name: string | null
  phone: string | null
  noshow_count: number
  is_booking_blocked: boolean
  blocked_reason: string | null
  blocked_at: string | null
}

export default function AttentionCustomersPage() {
  const [items, setItems] = useState<AttentionCustomer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true)

        // shop_id は管理画面前提で取得済み想定
        // ここでは一旦 query に直書き or util 化前提
        const shopId = 'CURRENT_SHOP_ID' // ← 後で差し替え

        const res = await fetch(
          `/api/admin/customers/attention?shop_id=${shopId}`,
          { cache: 'no-store' }
        )

        if (!res.ok) {
          throw new Error('failed to fetch')
        }

        const json = await res.json()
        setItems(json.items ?? [])
      } catch (e) {
        console.error(e)
        setError('注意顧客の取得に失敗しました')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold mb-2">⚠ 注意顧客一覧</h1>
      <p className="text-sm text-gray-500 mb-6">
        無断キャンセルが2回以上の顧客です
      </p>

      {loading && <div>読み込み中...</div>}
      {error && <div className="text-red-600">{error}</div>}

      {!loading && items.length === 0 && (
        <div className="text-gray-500">
          注意対象の顧客はいません
        </div>
      )}

      {items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="min-w-full border bg-white">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-2 text-left">状態</th>
                <th className="px-3 py-2 text-left">顧客名</th>
                <th className="px-3 py-2 text-left">電話番号</th>
                <th className="px-3 py-2 text-left">無断キャンセル</th>
                <th className="px-3 py-2 text-left">制限</th>
                <th className="px-3 py-2 text-left">理由</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="px-3 py-2">
                    {c.noshow_count >= 3 ? (
                      <span className="text-red-600 font-bold">⛔</span>
                    ) : (
                      <span className="text-yellow-600 font-bold">⚠</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {c.name ?? '（未登録）'}
                  </td>
                  <td className="px-3 py-2">
                    {c.phone ?? '-'}
                  </td>
                  <td className="px-3 py-2">
                    {c.noshow_count} 回
                  </td>
                  <td className="px-3 py-2">
                    {c.is_booking_blocked ? (
                      <span className="text-red-600 font-semibold">
                        制限中
                      </span>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-sm text-gray-600">
                    {c.blocked_reason ?? '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
