// app/api/admin/customers/[id]/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Params = { id: string }

export async function GET(
  req: Request,
  { params }: { params: Promise<Params> }
) {
  const { id } = await params
  const supabase = await createClient()

  /* =========================
     認証 & shop_id 取得
     ========================= */
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: admin } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('auth_user_id', user.id)
    .single()

  if (!admin?.shop_id) {
    return NextResponse.json({ error: 'Shop not found' }, { status: 403 })
  }

  /* =========================
     顧客基本情報
     ========================= */
  const { data: customer, error: customerError } = await supabase
    .from('customers')
    .select(`
      id, shop_id, name, phone, email, gender, birth_date, area, memo,
      total_reservations, total_cancellations, no_show_count,
      last_reserved_at, is_booking_blocked, blocked_reason, blocked_at,
      is_active, created_at, updated_at
    `)
    .eq('id', id)
    .eq('shop_id', admin.shop_id)
    .single()

  if (customerError || !customer) {
    return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
  }

  /* =========================
     予約履歴（A:ID一致 + C:ゲスト電話番号一致）
     ========================= */
  const { data: reservations, error: resError } = await supabase
    .from('reservations')
    .select(`
      id,
      start_at,
      end_at,
      status,
      total_price,
      phone,
      girl:girls ( id, name )
    `)
    .or(`customer_id.eq.${id},and(customer_id.is.null,phone.eq.${customer.phone})`)
    .eq('shop_id', admin.shop_id)
    .order('start_at', { ascending: false })
    .limit(50)

  if (resError) {
    console.error('[customer/detail/reservations]', resError)
  }

  /* =========================
     集計値の補正（キャンセルを除外して計算）
     ========================= */
  const validReservations = reservations?.filter(r => r.status !== 'canceled') ?? []
  
  return NextResponse.json({
    customer: {
      ...customer,
      // DBの値よりも最新の計算値を優先して返す
      total_reservations: validReservations.length,
      last_reserved_at: validReservations[0]?.start_at ?? customer.last_reserved_at,
    },
    reservations: reservations ?? [],
  })
}