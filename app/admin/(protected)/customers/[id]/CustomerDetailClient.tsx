'use client'

import { useState } from 'react'

/* ============================================================
   型定義（Client内限定拡張）
   ============================================================ */
type Reservation = {
  id: string
  start_at: string
  end_at: string
  status: string
  total_price: number
  customer_id: string | null
  phone: string | null
  name: string | null // 予約時の手入力名
  girl?: {
    name: string
  } | null
}

type Customer = {
  id: string
  name: string | null
  phone: string | null
  total_reservations: number
  is_booking_blocked: boolean
  blocked_reason: string | null
  memo: string | null
}

type Props = {
  customer: Customer
  reservations: Reservation[]
}

/* ============================================================
   サブコンポーネント：区分バッジ
   ============================================================ */
function CustomerTypeBadge({ isMember }: { isMember: boolean }) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold ${
        isMember ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
      }`}
    >
      {isMember ? '会員' : 'ゲスト'}
    </span>
  )
}

export default function CustomerDetailClient({ customer, reservations }: Props) {
  // state定義
  const [memo, setMemo] = useState(customer.memo ?? '')
  const [isBlocked, setIsBlocked] = useState(customer.is_booking_blocked)
  const [blockedReason, setBlockedReason] = useState(customer.blocked_reason ?? '')

  /* =========================
     業務ロジック：判定関数
     ========================= */
  
  // ✅ 修正：戻り値を boolean に明示キャスト
  const isMemberReservation = (r: Reservation): boolean => {
    return Boolean(
      r.customer_id === customer.id ||
      (r.customer_id === null && r.phone && r.phone === customer.phone)
    )
  }

  // 表示名：予約時名 > 顧客台帳名 > ゲスト様
  const getReservationDisplayName = (r: Reservation) => {
    return (
      r.name?.trim() ||
      customer.name?.trim() ||
      'ゲスト様'
    )
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      {/* 1. 基本情報カード */}
      <div className="bg-white border rounded-lg shadow-sm p-5 space-y-3">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {customer.name ?? '名前未設定'}
            </h1>
            <p className="text-gray-500 font-mono">{customer.phone ?? '番号なし'}</p>
          </div>
          <div className="text-right text-sm">
            <p className="text-gray-400">通算来店</p>
            <p className="text-xl font-bold text-gray-900">
              {customer.total_reservations} <span className="text-sm font-normal">回</span>
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 2. NG管理セクション */}
        <div className={`border rounded-lg p-4 space-y-3 shadow-sm ${isBlocked ? 'bg-red-50 border-red-200' : 'bg-white'}`}>
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 font-bold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 text-red-600 rounded focus:ring-red-500"
                checked={isBlocked}
                onChange={(e) => setIsBlocked(e.target.checked)}
              />
              予約ブロック（NG顧客）
            </label>
          </div>
          {isBlocked && (
            <textarea
              className="w-full border rounded p-2 text-sm h-24 focus:ring-1 focus:ring-red-400 outline-none"
              placeholder="NGに設定した具体的な理由を入力"
              value={blockedReason}
              onChange={(e) => setBlockedReason(e.target.value)}
            />
          )}
        </div>

        {/* 3. メモセクション */}
        <div className="bg-white border rounded-lg p-4 space-y-2 shadow-sm">
          <h3 className="text-sm font-bold text-gray-700">顧客メモ</h3>
          <textarea
            className="w-full border rounded p-2 text-sm h-24 focus:ring-1 focus:ring-blue-300 outline-none"
            placeholder="好み、NG事項など"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
          />
        </div>
      </div>

      {/* 4. 予約履歴テーブル */}
      <div className="bg-white border rounded-lg shadow-sm overflow-hidden">
        <div className="px-4 py-3 font-bold bg-gray-50 border-b flex justify-between">
          <span>予約履歴（直近50件）</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-500">
              <tr>
                <th className="text-left px-4 py-2 font-medium">日時</th>
                <th className="text-left px-4 py-2 font-medium">キャスト</th>
                <th className="text-left px-4 py-2 font-medium">顧客名(表示)</th>
                <th className="text-left px-4 py-2 font-medium">区分</th>
                <th className="text-left px-4 py-2 font-medium">状態</th>
                <th className="text-right px-4 py-2 font-medium">金額</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {reservations.map((r) => {
                // ✅ 戻り値が確実に boolean になったため、バッジへの渡しでエラーが出ない
                const isMember = isMemberReservation(r)
                const displayName = getReservationDisplayName(r)

                return (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap text-gray-600 font-mono">
                      {new Date(r.start_at).toLocaleString('ja-JP', {
                        month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
                      })}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {r.girl?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {displayName}
                    </td>
                    <td className="px-4 py-3">
                      <CustomerTypeBadge isMember={isMember} />
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                        r.status === 'confirmed' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                      }`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-gray-700">
                      ¥{r.total_price.toLocaleString()}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}