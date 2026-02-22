// app/lib/chat/getOrCreateChatRoom.ts
'use server'

import { createClient } from '@/lib/supabase/server'

export async function getOrCreateChatRoom(
  reservationId: string,
  shopId: string
) {
  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  // 既存ルーム確認（二重作成防止）
  const { data: existing, error: findError } = await supabase
    .from('chat_rooms')
    .select('id')
    .eq('reservation_id', reservationId)
    .maybeSingle()

  if (findError) {
    throw new Error('チャットルーム取得に失敗しました')
  }

  if (existing) {
    return existing.id
  }

  // なければ作成
  const { data: created, error: createError } = await supabase
    .from('chat_rooms')
    .insert({
      reservation_id: reservationId,
      shop_id: shopId,
    })
    .select('id')
    .single()

  if (createError || !created) {
    throw new Error('チャットルームの作成に失敗しました')
  }

  return created.id
}
