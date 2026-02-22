'use client'

import { useEffect, useState } from 'react'

type Diary = {
  id: string
  image_url: string
  body: string
  created_at: string
  girls: {
    girl_name: string
  }
}

export default function AdminGirlDiariesPage() {
  const [items, setItems] = useState<Diary[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Diary | null>(null)
  const [editBody, setEditBody] = useState('')

  /* =========================
     初期ロード
     ========================= */
  useEffect(() => {
    const load = async () => {
      const res = await fetch('/api/admin/girl-diaries', {
        cache: 'no-store',
      })
      const json = await res.json()
      setItems(json.items ?? [])
      setLoading(false)
    }
    load()
  }, [])

  /* =========================
     削除
     ========================= */
  const onDelete = async (id: string) => {
    if (!confirm('この写メ日記を削除しますか？')) return

    await fetch(`/api/admin/girl-diaries/${id}`, {
      method: 'DELETE',
    })

    setItems((prev) => prev.filter((i) => i.id !== id))
  }

  /* =========================
     編集保存
     ========================= */
  const onSaveEdit = async () => {
    if (!editing) return

    await fetch(`/api/admin/girl-diaries/${editing.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: editBody }),
    })

    setItems((prev) =>
      prev.map((i) =>
        i.id === editing.id ? { ...i, body: editBody } : i
      )
    )

    setEditing(null)
  }

  if (loading) {
    return <div style={{ padding: 24 }}>読み込み中...</div>
  }

  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 18, fontWeight: 'bold', marginBottom: 16 }}>
        写メ日記一覧（全キャスト）
      </h1>

      <div style={{ display: 'grid', gap: 16 }}>
        {items.map((d) => (
          <div
            key={d.id}
            style={{
              border: '1px solid #e5e7eb',
              borderRadius: 6,
              padding: 12,
              display: 'flex',
              gap: 12,
            }}
          >
            <img
              src={d.image_url}
              alt=""
              style={{
                width: 80,
                height: 80,
                objectFit: 'cover',
                borderRadius: 4,
              }}
            />

            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 'bold', fontSize: 14 }}>
                {d.girls.girl_name}
              </div>

              <div
                style={{
                  fontSize: 13,
                  color: '#374151',
                  margin: '6px 0',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {d.body}
              </div>

              <div style={{ fontSize: 11, color: '#6b7280' }}>
                投稿日：
                {new Date(d.created_at).toLocaleDateString()}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                onClick={() => {
                  setEditing(d)
                  setEditBody(d.body)
                }}
                style={{ fontSize: 12 }}
              >
                編集
              </button>

              <button
                onClick={() => onDelete(d.id)}
                style={{ fontSize: 12, color: 'red' }}
              >
                削除
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* ===== 編集モーダル ===== */}
      {editing && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              background: '#fff',
              padding: 16,
              width: 400,
              borderRadius: 6,
            }}
          >
            <h2 style={{ fontSize: 14, marginBottom: 8 }}>
              写メ日記 編集
            </h2>

            <textarea
              value={editBody}
              onChange={(e) => setEditBody(e.target.value)}
              rows={6}
              style={{ width: '100%' }}
            />

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 8,
                marginTop: 12,
              }}
            >
              <button onClick={() => setEditing(null)}>キャンセル</button>
              <button onClick={onSaveEdit}>保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
