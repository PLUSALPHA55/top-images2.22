// components/ReservationSummary.tsx

import type { Reservation } from '../types'
import { formatReservationTime } from '@/src/lib/formatters/formatReservationTime'
// ↑ パスはあなたの実プロジェクト構成に合わせて調整

type Props = {
  reservation: Reservation
}

export default function ReservationSummary({ reservation }: Props) {
  const time = formatReservationTime(
    reservation.start_time,
    reservation.end_time
  )

  return (
    <div className="border rounded p-4 bg-white space-y-3">
      {/* 顧客情報（将来JOINで差し替え予定） */}
      <div className="text-sm text-gray-600">
        電話番号：未取得
      </div>

      <div className="text-sm text-gray-600">
        名前：未取得
      </div>

      {/* 予約時間（統一ロジック） */}
      <div className="text-base">
        時間：{time.full}
      </div>

      {/* 金額 */}
      <div className="font-bold text-lg">
        合計金額：¥{(reservation.total_price ?? 0).toLocaleString()}
      </div>

      {/* ステータス */}
      <div className="text-sm text-gray-500">
        ステータス：{reservation.status ?? '-'}
      </div>
    </div>
  )
}
