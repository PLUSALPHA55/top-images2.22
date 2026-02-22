// app/admin/(protected)/reservations/[reservation_id]/types.ts

/**
 * 予約基本情報
 */
export type Reservation = {
  id: string
  shop_id: string
  girl_id: string | null
  course_id: string | null
  customer_id: string | null
  status: string | null

  // DB正：start_time / end_time
  start_time: string
  end_time: string

  total_price: number | null
  manual_adjustment: number | null

  created_at: string
  updated_at: string
}

/**
 * 予約オプション項目
 */
export type ReservationOption = {
  id: string
  reservation_id: string
  source_type: string
  source_id: string | null
  name: string
  price: number
  quantity: number
  sort_order: number
  created_at: string
}

/**
 * 顧客統計情報
 * ※ APIが返すカラムと一致させる
 */
export type CustomerStats = {
  shop_id: string
  customer_id: string
  visit_count: number
  cancel_count: number
  no_show_count: number
  total_spent: number
  avg_spent: number
  ltv: number
}

/**
 * 来店履歴
 * ※ いまのAPIが返す最低限構造に合わせる
 */
export type CustomerVisitLog = {
  id: string
  visit_date: string
  status: string
  duration?: number | null
  cancel_reason?: string | null

  //  追加
  girl_name?: string | null
  is_nomination?: boolean | null
}


/**
 * NGキャスト（UI用に整形済み）
 */
export type NgGirl = {
  id: string
  name: string
}

/**
 * 店舗手動調整
 */
export type ReservationDiscount = {
  id: string
  reservation_id: string
  amount: number
  reason: string | null
}

/**
 * 予約詳細レスポンス（API完全整合版）
 */
export type ReservationDetailResponse = {
  reservation: Reservation
  details: ReservationOption[]
  stats: CustomerStats | null
  visitLogs: CustomerVisitLog[]
  ngGirls: NgGirl[]
  discounts: ReservationDiscount[]
  customer: Customer | null
}
/**
 * 顧客基本情報
 */
export type Customer = {
  id: string
  member_no: string | null
  name: string | null
  phone: string | null
  email: string | null
}
