'use client'

import { useEffect, useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export default function ChatUnreadBadge() {
  const [count, setCount] = useState<number>(0)
  const [loaded, setLoaded] = useState(false)

  const loadUnread = async () => {
    const { data, error } = await supabase.rpc('get_admin_unread_count')

    if (error) {
      console.error('[ChatUnreadBadge]', error)
      return
    }

    setCount(Number(data ?? 0))
    setLoaded(true)
  }

  useEffect(() => {
    loadUnread()

    const channel = supabase
      .channel('admin-chat-unread')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
        },
        () => {
          loadUnread()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  // 未読0 or 未ロードは表示しない
  if (!loaded || count <= 0) return null

  return (
    <span className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
      {count}
    </span>
  )
}
