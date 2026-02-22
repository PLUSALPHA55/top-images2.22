'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'

/* =========================
   型定義
   ========================= */
type ChatMessage = {
  id: string
  message: string
  sender_type: 'admin' | 'customer'
  created_at: string
  is_read?: boolean
}

/* =========================
   日付フォーマット
   ========================= */
const formatDate = (value: string) => {
  const d = new Date(value)
  return d.toLocaleDateString('ja-JP', {
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  })
}

const formatTime = (value: string) => {
  const d = new Date(value)
  return d.toLocaleTimeString('ja-JP', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function AdminChatRoomPage() {
  const params = useParams()
  const roomId = params.room_id as string

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const bottomRef = useRef<HTMLDivElement | null>(null)

  /* =========================
     メッセージ取得
     ========================= */
  const loadMessages = async () => {
    if (!roomId) return

    const res = await fetch(
      `/api/admin/chat/${roomId}/messages`,
      { cache: 'no-store' }
    )

    const json = await res.json()
    setMessages(Array.isArray(json) ? json : [])
  }

  /* 初回ロード */
  useEffect(() => {
    loadMessages()
  }, [roomId])

  /* =========================
     既読処理（管理者）
     ========================= */
  useEffect(() => {
    if (!roomId) return

    fetch('/api/admin/chat/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room_id: roomId }),
    }).catch(() => {})
  }, [roomId])

  /* =========================
     自動スクロール
     ========================= */
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  /* =========================
     送信（確定版）
     ========================= */
  const sendMessage = async () => {
    const body = text.trim()
    if (!body) return

    setText('')

    // ① 楽観的UI追加
    setMessages((prev) => [
      ...prev,
      {
        id: `temp-${Date.now()}`,
        message: body,
        sender_type: 'admin',
        created_at: new Date().toISOString(),
        is_read: true,
      },
    ])

    // ② 正しい API に送信
    const res = await fetch('/api/admin/chat/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        room_id: roomId,
        message: body,
      }),
    })

    if (!res.ok) {
      console.error('send failed')
      await loadMessages()
      return
    }

    // ③ DB同期
    await loadMessages()
  }

  /* =========================
     描画（2カラム構成：左一覧 → 右チャット）
     ========================= */
  return (
    <div className="flex h-full min-h-0 bg-white">
      <div className="flex-1 flex flex-col min-h-0">
        {/* メッセージ一覧 */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {messages.map((m, index) => {
            const isAdmin = m.sender_type === 'admin'
            const prev = messages[index - 1]

            const showDate =
              !prev ||
              formatDate(prev.created_at) !== formatDate(m.created_at)

            return (
              <div key={m.id} className="space-y-1">
                {showDate && (
                  <div className="text-center text-[11px] text-gray-400 my-3">
                    {formatDate(m.created_at)}
                  </div>
                )}

                <div className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-[72%]">
                    <div
                      className={`px-4 py-2 rounded-lg text-sm whitespace-pre-wrap ${
                        isAdmin
                          ? 'bg-blue-500 text-white'
                          : 'bg-gray-200 text-gray-900'
                      }`}
                    >
                      {m.message}
                    </div>

                    <div
                      className={`mt-0.5 text-[10px] text-gray-400 ${
                        isAdmin ? 'text-right' : 'text-left'
                      }`}
                    >
                      {formatTime(m.created_at)}
                      {isAdmin && m.is_read && ' ・既読'}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
          <div ref={bottomRef} />
        </div>

        {/* 入力欄 */}
        <div className="border-t px-3 py-2 flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                sendMessage()
              }
            }}
            placeholder="メッセージを入力"
            className="flex-1 h-10 rounded-full border px-4 text-sm focus:outline-none"
          />
          <button
            onClick={sendMessage}
            disabled={!text.trim()}
            className="h-10 px-4 rounded-full bg-blue-500 text-white text-sm disabled:opacity-40"
          >
            送信
          </button>
        </div>
      </div>
    </div>
  )
}
