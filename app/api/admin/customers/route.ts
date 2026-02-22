// app/api/admin/customers/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(req: Request) {
  // ✅ Supabase client（同期）
  const supabase = createClient()

  const { searchParams } = new URL(req.url)

  // ------------------------------------
  // 必須パラメータ
  // ------------------------------------
  const shopId = searchParams.get('shop_id')
  if (!shopId) {
    return NextResponse.json(
      { error: 'shop_id is required' },
      { status: 400 }
    )
  }

  // ------------------------------------
  // オプションパラメータ
  // ------------------------------------
  const q = searchParams.get('q')?.trim() || ''
  const onlyNg = searchParams.get('only_ng') === 'true'
  const sort = searchParams.get('sort') || 'last_reserved_at_desc'

  // ------------------------------------
  // クエリ組み立て
  // ------------------------------------
  let query = supabase
    .from('customers')
    .select(
      `
      id,
      name,
      phone,
      memo,
      total_reservations,
      last_reserved_at,
      is_booking_blocked
      `
    )
    .eq('shop_id', shopId)
    .eq('is_active', true)

  if (onlyNg) {
    query = query.eq('is_booking_blocked', true)
  }

  if (q) {
    query = query.or(`name.ilike.%${q}%,phone.ilike.%${q}%`)
  }

  switch (sort) {
    case 'total_reservations_desc':
      query = query.order('total_reservations', { ascending: false })
      break
    case 'last_reserved_at_asc':
      query = query.order('last_reserved_at', { ascending: true })
      break
    case 'last_reserved_at_desc':
    default:
      query = query.order('last_reserved_at', {
        ascending: false,
        nullsFirst: false,
      })
      break
  }

  const { data, error } = await query

  if (error) {
    console.error('[admin/customers]', error)
    return NextResponse.json(
      { error: 'Failed to fetch customers' },
      { status: 500 }
    )
  }

  // ------------------------------------
  // UI向けに整形
  // ------------------------------------
  const items = (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    total_reservations: c.total_reservations,
    last_reserved_at: c.last_reserved_at,
    is_booking_blocked: c.is_booking_blocked,
    has_memo: Boolean(c.memo && c.memo.trim()),
  }))

  return NextResponse.json({ items })
}
