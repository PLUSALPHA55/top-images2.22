export type ShopProfile = {
  id?: string
  shop_id: string

  /* ================= 基本情報 ================= */
  name: string | null
  area: string | null
  shop_type: string | null
  address: string | null

  /* ================= お問い合わせ ================= */
  phone: string | null
  email: string | null
  line_contact: string | null

  /* ================= 画像（WebP 3サイズ） ================= */
  icon_url: string | null
  icon_url_md: string | null
  icon_url_sm: string | null

  cover_urls: string[]        // lg 最大3枚
  cover_urls_md: string[]     // md 最大3枚
  cover_urls_sm: string[]     // sm 最大3枚

  /* ================= 店舗プロフィール ================= */
  catch_copy: string | null
  description: string | null

  /* ================= 営業時間（正規化） ================= */
  business_from: string | null // "HH:mm"
  business_to: string | null
  reception_from: string | null
  reception_to: string | null
  regular_holiday: string | null

  /* ================= 決済 ================= */
  payment_cash: boolean
  payment_card: boolean
  card_fee_percent: number
  payment_qr: boolean

  card_brands: string[]
  qr_brands: string[]

  /* ================= SNS ================= */
  sns_x: string | null
  sns_instagram: string | null
  sns_line_id: string | null
  sns_bluesky: string | null
  sns_facebook: string | null

  created_at?: string
  updated_at?: string
}
