import { createClient } from '@/lib/supabase/server'
import ReservationListClient from './ReservationListClient'

export default async function AdminReservationsPage() {
  const supabase = createClient()

  // 1) 認証チェック
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  // 2) 管理者の店舗IDを取得
  const { data: shop } = await supabase
    .from('shops')
    .select('id')
    .eq('owner_id', user.id)
    .single()

  if (!shop) return <div>店舗情報が見つかりません。</div>

  // 3) 予約データの取得（顧客名を含めるように修正）
  const { data, error } = await supabase
    .from('reservations')
    .select(`
      id,
      start_time,
      end_time,
      total_price,
      status,
      created_at,
      customer:customer_id (
        id,
        name
      ),
      girl:girls!left (
        id,
        name
      ),
      course:courses!left (
        id,
        name
      )
    `)
    .eq('shop_id', shop.id)
    .order('start_time', { ascending: false }) // 時間順に戻しました

  if (error) {
    console.error('予約データの取得に失敗しました:', error)
    return <div>エラーが発生しました</div>
  }

  // 4) データの正規化（ゲスト表示をDBの名前優先に）
  const reservations = (data ?? []).map(r => ({
    ...r,
    // 顧客名がいればその名前、なければ「ゲスト」
    customer_name: (r.customer as any)?.name || 'ゲスト',
    girl: Array.isArray(r.girl) ? r.girl[0] ?? null : r.girl,
    course: Array.isArray(r.course) ? r.course[0] ?? null : r.course,
  }))

  return <ReservationListClient reservations={reservations} />
}