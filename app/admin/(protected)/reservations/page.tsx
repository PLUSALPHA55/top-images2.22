import { createClient } from '@/lib/supabase/server'
import ReservationListClient from './ReservationListClient'

export default async function AdminReservationsPage() {
  const supabase = createClient()

  // 1) 認証チェック
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  // 2) 予約データの取得（実在が不確実な name/phone を排除）
  const { data, error } = await supabase
    .from('reservations')
    .select(`
      id,
      start_time,
      end_time,
      total_price,
      status,

      girl:girls!left (
        id,
        name
      ),

      course:courses!left (
        id,
        name
      )
    `)
    .order('start_time', { ascending: false })

  if (error) {
    console.error('予約データの取得に失敗しました:', error)
    return (
      <div className="p-4 text-red-500 bg-red-50 rounded-lg">
        予約データの取得に失敗しました (Error: {error.message})
      </div>
    )
  }

  // 3) 配列 JOIN を 1件 or null に正規化
  const reservations = (data ?? []).map(r => ({
    ...r,
    girl: Array.isArray(r.girl) ? r.girl[0] ?? null : r.girl,
    course: Array.isArray(r.course) ? r.course[0] ?? null : r.course,
  }))

  return <ReservationListClient reservations={reservations} />
}