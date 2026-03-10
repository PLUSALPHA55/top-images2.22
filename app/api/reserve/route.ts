export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   POST
   ========================= */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'invalid body' },
        { status: 400 }
      )
    }

    const {
      shop_id,
      customer_id,
      girl_id,
      course_id,
      start_time,
      end_time,
    } = body as Record<string, unknown>

    /* =========================
       ① 必須パラメータチェック
       ========================= */
    if (
      typeof shop_id !== 'string' ||
      typeof customer_id !== 'string' ||
      typeof girl_id !== 'string' ||
      typeof course_id !== 'string' ||
      typeof start_time !== 'string' ||
      typeof end_time !== 'string'
    ) {
      return NextResponse.json(
        { error: 'required parameters missing' },
        { status: 400 }
      )
    }

    // ✅ Supabase（同期・await しない）
    const supabase = createClient()

    /* =========================
       ② 顧客の予約制限チェック（E-1）
       ========================= */
    const { data: customer, error: customerError } = await supabase
      .from('customers')
      .select('is_booking_blocked, blocked_reason')
      .eq('id', customer_id)
      .single()

    if (customerError || !customer) {
      console.error('[reserve:customer]', customerError)
      return NextResponse.json(
        { error: 'customer not found' },
        { status: 404 }
      )
    }

    if (customer.is_booking_blocked) {
      return NextResponse.json(
        {
          error: 'booking_blocked',
          message:
            customer.blocked_reason ??
            '現在このアカウントでは予約を受け付けていません。',
        },
        { status: 403 }
      )
    }
/* =========================
   ③ コース取得
   ========================= */

const { data: course } = await supabase
  .from('courses')
  .select('name, duration_minutes')
  .eq('id', course_id)
  .single()
console.log('course_id', course_id)
console.log('course', course)
/* =========================
   ④ 予約作成
   ========================= */

const { error: insertError } = await supabase
  .from('reservations')
  .insert({
    shop_id,
    customer_id,
    girl_id,
    course_id,

    course_name: course?.name ?? null,
    course_minutes: course?.duration_minutes ?? null,

    start_time,
    end_time,

    status: 'pending',
    display_status: 'pending',
    source: 'web',
  })

    if (insertError) {
      console.error('[reserve:insert]', insertError)
      return NextResponse.json(
        { error: 'failed' },
        { status: 500 }
      )
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[reserve]', e)
    return NextResponse.json(
      { error: 'failed' },
      { status: 500 }
    )
  }
}
