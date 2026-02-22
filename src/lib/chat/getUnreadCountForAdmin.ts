// lib/chat/getUnreadCountForAdmin.ts
'use server'

import { createClient } from '@/lib/supabase/server'

export async function getUnreadCountForAdmin(
  shopId: string,
  adminId: string
) {
  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  const { data, error } = await supabase.rpc(
    'get_admin_unread_count',
    {
      p_shop_id: shopId,
      p_admin_id: adminId,
    }
  )

  if (error) {
    throw new Error('未読件数の取得に失敗しました')
  }

  return data ?? 0
}
