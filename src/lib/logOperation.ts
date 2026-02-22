import { adminSupabase } from '@/lib/supabase/admin'

type LogOperationParams = {
  shopId?: string | null
  reservationId?: string | null
  operationType: 'confirm' | 'cancel' | 'update_status'
  actorType: 'admin' | 'system'
  actorId?: string | null
  reason?: string | null
}

export async function logOperation({
  shopId,
  reservationId,
  operationType,
  actorType,
  actorId,
  reason,
}: LogOperationParams) {
  const { error } = await adminSupabase.from('operation_logs').insert({
    shop_id: shopId ?? null,
    reservation_id: reservationId ?? null,
    operation_type: operationType,
    actor_type: actorType,
    actor_id: actorId ?? null,
    change_reason: reason ?? null,
    logic_version: 'v1',
  })

  if (error) {
    console.error('[logOperation]', error)
  }
}
