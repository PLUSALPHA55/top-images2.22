// app/api/admin/customers/[id]/block/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Params = { id: string }

export async function POST(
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
    .select('id, shop_id')
    .eq('auth_user_id', user.id)
    .single()

  if (!admin?.shop_id) {
    return NextResponse.json({ error: 'Shop not found' }, { status: 403 })
  }

  /* =========================
     リクエストボディ
     ========================= */
  const body = await req.json()
  const isBlocked = body?.is_booking_blocked
  const reason = body?.reason?.trim()

  if (typeof isBlocked !== 'boolean') {
    return NextResponse.json({ error: 'Status is required' }, { status: 400 })
  }
  if (isBlocked && !reason) {
    return NextResponse.json({ error: 'Reason is required for blocking' }, { status: 400 })
  }

  /* =========================
     ブロック / 解除 更新（shop_idガード付き）
     ========================= */
  const updatePayload = {
    is_booking_blocked: isBlocked,
    blocked_reason: isBlocked ? reason : null,
    blocked_at: isBlocked ? new Date().toISOString() : null,
    // 更新者の記録（customersテーブルにカラムがある前提）
    updated_at: new Date().toISOString()
  }

  const { error: updateError } = await supabase
    .from('customers')
    .update(updatePayload)
    .eq('id', id)
    .eq('shop_id', admin.shop_id)

  if (updateError) {
    console.error('[customer/block]', updateError)
    return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}