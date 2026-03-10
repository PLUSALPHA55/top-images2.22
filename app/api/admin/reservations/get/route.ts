export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { adminSupabase } from '@/lib/supabase/admin'

export async function GET() {
  const { data, error } = await adminSupabase
    .from('reservations')
    .select(`
      id,
      shop_id,
      girl_id,
      start_time,
      end_time,
      status,
      nomination_type,
      course_id,
      total_price,
      manual_adjustment,
      channel,
      customer:customer_id (
        id,
        name,
        phone
      ),
      girl:girl_id (
        id,
        name
      ),
      courses (
        id,
        name
      ),
      reservation_options (
        id,
        option_id,
        options (
          id,
          name,
          extra_price
        )
      )
    `)
    .order('start_time', { ascending: true })

  if (error) {
    console.error('[admin/reservations/get]', error)
    return NextResponse.json({ reservations: [] }, { status: 500 })
  }

  const reservations = (data ?? []).map((r) => {
    const course =
      Array.isArray(r.courses) && r.courses.length > 0
        ? {
            id: r.courses[0].id,
            name: r.courses[0].name,
          }
        : null

    const options =
      r.reservation_options?.map((ro: any) => ({
        id: ro.options?.id,
        name: ro.options?.name,
        extra_price: ro.options?.extra_price,
      })) ?? []

    return {
      id: r.id,
      shop_id: r.shop_id,
      start_time: r.start_time,
      end_time: r.end_time,
      status: r.status,
      nomination_type: r.nomination_type ?? null,
      total_price: r.total_price ?? 0,
      manual_adjustment: r.manual_adjustment ?? 0,
      channel: r.channel ?? null,
      customer: r.customer ?? null,
      girl: r.girl ?? null,
      course_id: r.course_id ?? null,
      course,
      options,
    }
  })

  return NextResponse.json({ reservations })
}