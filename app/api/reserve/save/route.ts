import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type NominationType = 'free' | 'nomination' | 'main' | 'special'

const ALLOWED_TYPES: readonly NominationType[] = [
  'free',
  'nomination',
  'main',
  'special',
]

function isNominationType(v: unknown): v is NominationType {
  return typeof v === 'string' && ALLOWED_TYPES.includes(v as NominationType)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()

    const {
      shop_id,
      girl_id,
      course_id,
      start,
      end,
      customer_name,
      customer_phone,
      nomination_type,
    } = body as Record<string, unknown>

    if (
      typeof shop_id !== 'string' ||
      typeof girl_id !== 'string' ||
      typeof course_id !== 'string' ||
      typeof start !== 'string' ||
      typeof end !== 'string' ||
      typeof customer_name !== 'string' ||
      typeof customer_phone !== 'string'
    ) {
      return NextResponse.json(
        { error: '入力不備があります' },
        { status: 400 }
      )
    }

    const supabase = createClient()

    // ==========================
    // ① 顧客 upsert（店舗単位）
    // ==========================
    let customerId: string

    const { data: existingCustomer } = await supabase
      .from('customers')
      .select('id')
      .eq('phone', customer_phone)
      .eq('shop_id', shop_id)
      .single()

    if (existingCustomer) {
      customerId = existingCustomer.id
    } else {
      const { data: newCustomer, error: customerError } = await supabase
        .from('customers')
        .insert({
          shop_id,
          name: customer_name,
          phone: customer_phone,
        })
        .select()
        .single()

      if (customerError || !newCustomer) {
        return NextResponse.json(
          { error: '顧客登録に失敗しました' },
          { status: 500 }
        )
      }

      customerId = newCustomer.id
    }

    // ==========================
    // ② 指名料取得（安全参照）
    // ==========================
    let nominationFee = 0
    let safeNominationType: NominationType | null = null

    if (isNominationType(nomination_type)) {
      safeNominationType = nomination_type

      const { data: feeRow } = await supabase
        .from('shop_nomination_fees')
        .select('price')
        .eq('shop_id', shop_id)
        .eq('type', nomination_type)
        .eq('is_active', true)
        .single()

      nominationFee = feeRow?.price ?? 0
    }

    // ==========================
    // ③ コース価格取得
    // ==========================
    const { data: course } = await supabase
      .from('courses')
      .select('price')
      .eq('id', course_id)
      .single()

    const basePrice = course?.price ?? 0
    const totalPrice = basePrice + nominationFee

    // ==========================
    // ④ 予約保存（現在のDB構造準拠）
    // ==========================
    const { data, error } = await supabase
      .from('reservations')
      .insert({
        shop_id,
        girl_id,
        course_id,
        start_time: start,
        end_time: end,
        customer_id: customerId,
        nomination_type: safeNominationType,
        nomination_fee: nominationFee,
        total_price: totalPrice,
        status: 'pending',
      })
      .select()
      .single()

    if (error) {
      console.error('[reservations insert]', error)
      return NextResponse.json(
        { error: '予約保存に失敗しました' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      ok: true,
      reservation: data,
    })
  } catch (err) {
    console.error('[reservations POST]', err)
    return NextResponse.json(
      { error: 'サーバーエラー' },
      { status: 500 }
    )
  }
}