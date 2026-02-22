// app/admin/(protected)/customers/types/index.ts
export type Customer = {
  id: string
  name: string | null
  phone: string | null
  created_at: string

  // NG管理
  is_booking_blocked: boolean
  ng_reason: string | null

  // メモ
  note: string | null

  // ▼ 以下は page.tsx で合成する表示用
  total_reservations?: number
  reservations?: CustomerReservation[]
}

export type CustomerReservation = {
  id: string
  start_time: string
  end_time: string
  status: string
  phone: string | null

  girl?: {
    id: string
    name: string
  } | null

  course?: {
    id: string
    name: string
  } | null
}
