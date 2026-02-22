'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import ChatSendForm from './ChatSendForm'

type Message = {
  id: string
  sender_type: string
  message: string
  created_at: string
}

export default function ChatRoomClient({ roomId }: { roomId: string }) {
  const [messages, setMessages] = useState<Message[]>([])
  const supabase = createClient()

  // ① メッセージ取得
  useEffect(() => {
    const loadMessages = async () => {
      const { data } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at')

      setMessages(data ?? [])
    }

    loadMessages()
  }, [roomId])

  // ② 👈 ここ！既読処理（この useEffect）
  useEffect(() => {
    const markAsRead = async () => {
      await supabase
        .from('chat_room_participants')
        .upsert(
          {
            room_id: roomId,
            user_type: 'admin',
            user_id: null,
            last_read_at: new Date().toISOString(),
          },
          {
            onConflict: 'room_id,user_type,user_id',
          }
        )
    }

    markAsRead()
  }, [roomId])

  // ③ Realtime subscribe（すでに実装済みでOK）

  return (
    <div>
      <h2>Chat Room</h2>

      {messages.map((m) => (
        <div key={m.id}>
          <b>{m.sender_type}</b>：{m.message}
        </div>
      ))}

      <ChatSendForm roomId={roomId} />
    </div>
  )
}
