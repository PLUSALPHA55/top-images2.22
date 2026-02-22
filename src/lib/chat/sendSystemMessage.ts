// lib/chat/sendSystemMessage.ts
'use server'

import { createClient } from '@/lib/supabase/server'

export async function sendSystemMessage(
  roomId: string,
  message: string
) {
  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  const { error } = await supabase
    .from('chat_messages')
    .insert({
      room_id: roomId,
      sender_type: 'system',
      sender_id: null,
      message,
    })

  if (error) {
    throw new Error('システムメッセージの送信に失敗しました')
  }
}
