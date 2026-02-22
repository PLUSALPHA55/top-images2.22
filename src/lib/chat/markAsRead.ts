// lib/chat/markChatAsRead.ts
'use server'

import { createClient } from '@/lib/supabase/server'

export async function markChatAsRead(
  roomId: string,
  userType: 'admin' | 'customer' | 'girl',
  userId: string
) {
  // ✅ Supabase（同期・await しない）
  const supabase = createClient()
  const now = new Date().toISOString()

  const { error } = await supabase
    .from('chat_room_participants')
    .upsert(
      {
        room_id: roomId,
        user_type: userType,
        user_id: userId,
        last_read_at: now,
      },
      {
        onConflict: 'room_id,user_type,user_id',
      }
    )

  if (error) {
    throw new Error('既読更新に失敗しました')
  }
}
