'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function ChatSendForm({ roomId }: { roomId: string }) {
  const supabase = createClient()
  const [text, setText] = useState('')

  const send = async () => {
    if (!text.trim()) return

    await supabase.from('chat_messages').insert({
      room_id: roomId,
      sender_type: 'admin',
      message: text,
    })

    setText('')
  }

  return (
    <div style={{ marginTop: 8 }}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="メッセージ"
      />
      <button onClick={send}>送信</button>
    </div>
  )
}
