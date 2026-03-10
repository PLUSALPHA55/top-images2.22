import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ReservationDetailClient from './ReservationDetailClient'

type PageProps = {
  params: { reservation_id: string }
}

export default async function ReservationDetailPage({ params }: PageProps) {
  const { reservation_id } = params

  if (!reservation_id) {
    notFound()
  }

  const supabase = createClient()

  /* -----------------------------
      1. 予約取得
  ----------------------------- */
  const { data: reservation, error: reservationError } = await supabase
    .from('reservations')
    .select('*')
    .eq('id', reservation_id)
    .single()

  if (reservationError || !reservation) {
    console.error('RESERVATION_FETCH_ERROR', reservationError)
    notFound()
  }

  /* -----------------------------
      2. 顧客取得 (電話番号とマスタ名の取得)
  ----------------------------- */
  let customer: {
    id: string
    name: string | null
    phone: string | null
  } | null = null

  if (reservation.customer_id) {
    const { data: customerData, error: customerError } = await supabase
      .from('customers')
      .select('id, name, phone')
      .eq('id', reservation.customer_id)
      .eq('shop_id', reservation.shop_id)
      .maybeSingle()

    if (customerError) {
      console.error('CUSTOMER_FETCH_ERROR', customerError)
    }
    customer = customerData ?? null
  }

  /* 【重要】名前の決定ロジック
     予約テーブルの customer_name を最優先。
     今回の予約で入力されていれば、顧客マスタが「00」でも「を表示します。
  */
  const displayName = reservation.customer_name || customer?.name || (reservation.customer_id ? '（名前なし会員）' : 'ゲスト');

  /* -----------------------------
      3. 顧客統計
  ----------------------------- */
  let stats = { visit_count: 0, cancel_count: 0, no_show_count: 0, nomination_count: 0 }
  if (reservation.customer_id) {
    const { data: statRows } = await supabase
      .from('reservations')
      .select('status, nomination_type')
      .eq('customer_id', reservation.customer_id)
      .eq('shop_id', reservation.shop_id)

    if (statRows) {
      stats.visit_count = statRows.filter(r => r.status === 'completed').length
      stats.cancel_count = statRows.filter(r => r.status === 'canceled').length
      stats.no_show_count = statRows.filter(r => r.status === 'no_show').length
      stats.nomination_count = statRows.filter(r => r.nomination_type === 'nomination' || r.nomination_type === 'main_nomination').length
    }
  }

  /* -----------------------------
      4. 来店履歴
  ----------------------------- */
  let visitLogs: any[] = []
  if (reservation.customer_id) {
    const { data: logs } = await supabase
      .from('reservations')
      .select(`
        id,
        start_time,
        course_name,
        nomination_type,
        girl:girls(name)
      `)
      .eq('customer_id', reservation.customer_id)
      .eq('shop_id', reservation.shop_id)
      .eq('status', 'completed')
      .order('start_time', { ascending: false })

    visitLogs = logs ?? []
  }

  /* -----------------------------
      5. オプション取得
  ----------------------------- */
  const { data: optionRows } = await supabase
    .from('reservation_options')
    .select('option_id')
    .eq('reservation_id', reservation_id)

  const selectedOptionIds = optionRows?.map(r => String(r.option_id)) || []

  let details: any[] = []
  if (selectedOptionIds.length > 0) {
    const { data: options } = await supabase
      .from('options')
      .select('id, name, price')
      .in('id', selectedOptionIds)

    details = options?.map((o) => ({
      option_id: o.id,
      option_name: o.name,
      price: o.price,
    })) ?? []
  }

/* -----------------------------
      6. payload (ここを修正)
  ----------------------------- */
  const payload = {
    reservation: {
      ...reservation,
      customer_name: displayName // これで「名前」が出る
    },
    // customerがnullでも、予約時の電話番号を入れてClientに渡す
    customer: {
      id: customer?.id || reservation.customer_id,
      name: displayName,
      phone: reservation.customer_phone || customer?.phone || '' // 予約時の番号を優先
    },
    stats,
    visitLogs,
    selectedOptionIds,
    ngGirls: [],
    details,
    discounts: [],
  }

  return <ReservationDetailClient data={payload} />
}