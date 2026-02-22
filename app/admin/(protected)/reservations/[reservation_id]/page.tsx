// app/admin/(protected)/reservations/[reservation_id]/page.tsx

import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ReservationDetailClient from './ReservationDetailClient'

type PageProps = {
  params: {
    reservation_id: string
  }
}

export default async function ReservationDetailPage({ params }: PageProps) {
  const { reservation_id } = params
  if (!reservation_id) notFound()

  const supabase = createClient()

  const { data, error } = await supabase
    .from('reservations')
    .select('*')
    .eq('id', reservation_id)
    .maybeSingle()

  if (error || !data) {
    notFound()
  }

  // 🔥 必ず構造を揃える
  const payload = {
    reservation: data,
    customer: null,
    stats: null,
    visitLogs: [],
    ngGirls: [],
    details: [],
    discounts: [],
  }

  return <ReservationDetailClient data={payload} />
}
