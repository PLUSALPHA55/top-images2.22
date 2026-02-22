'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

type ChatRoomRow = {
  room_id: string
  customer_name: string | null
  last_message: string | null
  last_message_at: string | null
  unread_count: number
}

const formatTime = (value: string | null) => {
  if (!value) return ''
  const d = new Date(value)
  return d.toLocaleTimeString('ja-JP', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [rooms, setRooms] = useState<ChatRoomRow[]>([])
  const searchParams = useSearchParams()
  const activeRoomId = searchParams.get('room')

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/admin/chat/list', {
          cache: 'no-store',
        })
        const json = await res.json()
        setRooms(Array.isArray(json.rooms) ? json.rooms : [])
      } catch (err) {
        console.error('[chat/layout] fetch error', err)
        setRooms([])
      }
    }

    load()
  }, [])

  return (
    <div className="flex h-full min-h-0">
      {/* ===== 左：チャット一覧 ===== */}
      <aside className="w-80 border-r overflow-y-auto bg-white">
        <div className="p-3 border-b font-medium">
          チャット
        </div>

        {rooms.length === 0 && (
          <div className="p-4 text-sm text-gray-400">
            チャットはありません
          </div>
        )}

        {rooms.map((room) => {
          const isActive = activeRoomId === room.room_id
          const name = room.customer_name || 'お客様'

          return (
            <Link
              key={room.room_id}
              href={`/admin/chat/${room.room_id}?room=${room.room_id}`}
              className={[
                'block px-4 py-3 border-b transition',
                isActive
                  ? 'bg-blue-50'
                  : 'hover:bg-gray-50',
              ].join(' ')}
            >
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium">
                  {name}
                </div>

                {room.unread_count > 0 && (
                  <span className="inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-blue-600 px-1 text-[11px] text-white">
                    {room.unread_count}
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="text-xs text-gray-500 truncate">
                  {room.last_message || '（メッセージなし）'}
                </div>
                <div className="text-[10px] text-gray-400 whitespace-nowrap">
                  {formatTime(room.last_message_at)}
                </div>
              </div>
            </Link>
          )
        })}
      </aside>

      {/* ===== 右：本文 ===== */}
      <section className="flex-1 min-h-0">
        {children}
      </section>
    </div>
  )
}
