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
      course_id,
      courses (
        id,
        name
      )
    `)
    .order('start_time', { ascending: true })

  if (error) {
    console.error('[admin/reservations/get]', error)
    return NextResponse.json(
      { reservations: [] },
      { status: 500 }
    )
  }

  const reservations = (data ?? []).map((r) => {
    const course =
      Array.isArray(r.courses) && r.courses.length > 0
        ? {
            id: r.courses[0].id,
            name: r.courses[0].name,
          }
        : null

    return {
      id: r.id,
      shop_id: r.shop_id,
      girl_id: r.girl_id,
      start_time: r.start_time,
      end_time: r.end_time,
      status: r.status,
      course_id: r.course_id ?? null,
      course,
    }
  })

  return NextResponse.json({ reservations })
}
