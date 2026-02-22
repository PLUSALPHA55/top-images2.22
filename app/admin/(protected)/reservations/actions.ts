'use server'

import { adminSupabase } from '@/lib/supabase/admin'
import { logOperation } from '@/lib/logOperation'
import { revalidatePath } from 'next/cache'

export async function updateReservationStatusAction(formData: FormData) {
  const reservationId = (formData.get('reservationId') || formData.get('reservation_id')) as string
  const nextStatus = formData.get('status') as string
  const reason = (formData.get('reason') as string) || null

  if (!reservationId || !nextStatus) {
    throw new Error('invalid input: reservationId and status are required')
  }

  // ① 現在の状態を取得
  const { data: reservation, error: fetchError } = await adminSupabase
    .from('reservations')
    .select('id, shop_id, customer_id, total_price, start_time, end_time, status')
    .eq('id', reservationId)
    .single()

  if (fetchError || !reservation) throw new Error('reservation not found')

  const oldStatus = reservation.status
  const { shop_id, customer_id, total_price } = reservation

  // 🔵 改善点：ステータスに変更がない場合でも、キャッシュを最新化して早期リターン
  // これにより、UI上のステータスとDBの乖離を解消する（Stale対策）
  if (oldStatus === nextStatus) {
    revalidatePath('/admin/reservations', 'layout')
    revalidatePath(`/admin/reservations/${reservationId}`)
    return
  }

  // ② ステータス更新（メイン）
  const { error: updateError } = await adminSupabase
    .from('reservations')
    .update({ status: nextStatus })
    .eq('id', reservationId)

  if (updateError) throw new Error('failed to update reservation status')

  // 顧客紐付けがない場合は、ここで完了（再検証は最後に行う）
  if (!customer_id) {
    revalidatePath('/admin/reservations', 'layout')
    revalidatePath(`/admin/reservations/${reservationId}`)
    return
  }

  // ③ 履歴のUPSERT（予約ID単位で一意性を担保）
  await adminSupabase
    .from('customer_visit_logs')
    .upsert(
      {
        shop_id,
        customer_id,
        reservation_id: reservationId,
        visit_date: reservation.start_time,
        status: nextStatus,
        cancel_reason: nextStatus === 'canceled' ? reason : null,
      },
      { onConflict: 'reservation_id' }
    )

  // ④ 統計計算ロジック（.maybeSingle() で新規客対応）
  const { data: stats, error: statsError } = await adminSupabase
    .from('customer_stats')
    .select('*')
    .eq('shop_id', shop_id)
    .eq('customer_id', customer_id)
    .maybeSingle()

  if (statsError) throw new Error('failed to fetch customer stats')

  let visitDelta = 0
  let spentDelta = 0
  let cancelDelta = 0

  // ステータス遷移による差分計算
  if (nextStatus === 'completed' && oldStatus !== 'completed') {
    visitDelta = 1
    spentDelta = total_price ?? 0
  } else if (oldStatus === 'completed' && nextStatus !== 'completed') {
    visitDelta = -1
    spentDelta = -(total_price ?? 0)
  }

  if (nextStatus === 'canceled' && oldStatus !== 'canceled') {
    cancelDelta = 1
  } else if (oldStatus === 'canceled' && nextStatus !== 'canceled') {
    cancelDelta = -1
  }

  // ⑤ 統計の反映
  if (visitDelta !== 0 || spentDelta !== 0 || cancelDelta !== 0) {
    // 💡 将来的な究極形：ここは RPC (PostgreSQL function) で 
    // update customer_stats set visit_count = visit_count + visitDelta... 
    // と呼ぶのが、レースコンディションに対する完全な正解。
    
    const newVisitCount = Math.max(0, (stats?.visit_count ?? 0) + visitDelta)
    const newTotalSpent = Math.max(0, (stats?.total_spent ?? 0) + spentDelta)
    const newCancelCount = Math.max(0, (stats?.cancel_count ?? 0) + cancelDelta)

    const { error: upsertError } = await adminSupabase.from('customer_stats').upsert(
      {
        shop_id,
        customer_id,
        visit_count: newVisitCount,
        total_spent: newTotalSpent,
        cancel_count: newCancelCount,
        avg_spent: newVisitCount > 0 ? Math.floor(newTotalSpent / newVisitCount) : 0,
        ltv: newTotalSpent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id,customer_id' }
    )

    if (upsertError) throw new Error('failed to update customer stats')
  }

  // ⑥ 監査ログの記録
  await logOperation({
    shopId: shop_id,
    reservationId,
    operationType: nextStatus === 'canceled' ? 'cancel' : 'confirm',
    actorType: 'admin',
    actorId: null, // セッションから取得した adminId があればセット
    reason,
  })

  // ⑦ 最終再検証
  revalidatePath('/admin/reservations', 'layout')
  revalidatePath(`/admin/reservations/${reservationId}`)
}