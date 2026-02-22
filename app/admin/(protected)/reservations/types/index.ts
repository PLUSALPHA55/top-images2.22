// app/admin/(protected)/reservations/types/index.ts
export type Reservation = {
  id: string
  shop_id: string
  girl_id: string | null
  customer_id: string | null

  // 予約者情報（一覧で使う）
  name: string | null
  phone: string
  total_price: number

  start_time: string
  end_time: string
  status: 'confirmed' | 'completed' | 'canceled' | string

  // JOINはキャストとコースのみ（Aルート）
  girl?: {
    id: string
    name: string
  } | null

  course?: {
    id: string
    name: string
  } | null

  // 将来用（今は無くてもOK）
  display_status?: 'noshow' | 'canceled'
}
