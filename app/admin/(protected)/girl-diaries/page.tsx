'use client'

import { useEffect, useMemo, useState } from 'react'

/* =========================
   Types
========================= */
type Diary = {
  id: string
  girl_id: string
  body: string | null
  image_url: string
  created_at: string
}

type Girl = {
  id: string
  name: string
}

export default function GirlDiariesPage() {
  /* ===== 一覧 ===== */
  const [items, setItems] = useState<Diary[]>([])
  const [girls, setGirls] = useState<Girl[]>([])
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(true)

  /* ===== 一括削除 ===== */
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set())
  const allChecked =
    items.length > 0 && checkedIds.size === items.length

  /* ===== 投稿 ===== */
  const [postGirlId, setPostGirlId] = useState('')
  const [postBody, setPostBody] = useState('')
  const [postImageUrl, setPostImageUrl] = useState('')
  const [uploading, setUploading] = useState(false)

  /* ===== 編集 ===== */
  const [editing, setEditing] = useState<Diary | null>(null)
  const [editBody, setEditBody] = useState('')
  const [editImageUrl, setEditImageUrl] = useState('')
  const [editUploading, setEditUploading] = useState(false)

  /* =========================
     初期取得
  ========================= */
  useEffect(() => {
    const load = async () => {
      setLoading(true)

      const [dRes, gRes] = await Promise.all([
        fetch('/api/admin/girl-diaries', { cache: 'no-store' }),
        fetch('/api/admin/girls', { cache: 'no-store' }),
      ])

      const dJson = await dRes.json()
      const gJson = await gRes.json()

      setItems(dJson.items ?? [])
      setGirls(gJson.items ?? [])
      setLoading(false)
    }

    load()
  }, [])

  /* =========================
     girl_id → name
  ========================= */
  const girlMap = useMemo(() => {
    const map = new Map<string, string>()
    girls.forEach(g => map.set(g.id, g.name))
    return map
  }, [girls])

  /* =========================
     検索
  ========================= */
  const filtered = useMemo(() => {
    if (!keyword) return items
    return items.filter(item =>
      (girlMap.get(item.girl_id) ?? '').includes(keyword)
    )
  }, [items, keyword, girlMap])

  /* =========================
     チェック操作
  ========================= */
  const toggleAll = () => {
    if (allChecked) {
      setCheckedIds(new Set())
    } else {
      setCheckedIds(new Set(items.map(i => i.id)))
    }
  }

  const toggleOne = (id: string) => {
    setCheckedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  /* =========================
     一括削除
  ========================= */
  const handleBulkDelete = async () => {
    if (checkedIds.size === 0) return
    if (!confirm('選択した写メ日記を削除しますか？')) return

    await Promise.all(
      Array.from(checkedIds).map(id =>
        fetch(`/api/admin/girl-diaries/${id}`, {
          method: 'DELETE',
        })
      )
    )

    setItems(prev => prev.filter(i => !checkedIds.has(i.id)))
    setCheckedIds(new Set())
  }

  /* =========================
     画像アップロード（共通）
  ========================= */
  const uploadImage = async (
    file: File,
    setUrl: (v: string) => void,
    setLoadingState: (v: boolean) => void
  ) => {
    setLoadingState(true)

    const formData = new FormData()
    formData.append('file', file)

    const res = await fetch(
      '/api/admin/upload/girl-diary-image',
      {
        method: 'POST',
        body: formData,
      }
    )

    const json = await res.json()

    if (!res.ok) {
      alert(json.error ?? '画像アップロード失敗')
      setLoadingState(false)
      return
    }

    setUrl(json.url)
    setLoadingState(false)
  }

  /* =========================
     投稿
  ========================= */
  const handlePost = async () => {
    if (!postGirlId || !postImageUrl) {
      alert('女の子と画像は必須です')
      return
    }

    const res = await fetch('/api/admin/girl-diaries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        girl_id: postGirlId,
        image_url: postImageUrl,
        body: postBody || null,
      }),
    })

    if (!res.ok) {
      alert('投稿に失敗しました')
      return
    }

    setItems(prev => [
      {
        id: crypto.randomUUID(),
        girl_id: postGirlId,
        image_url: postImageUrl,
        body: postBody || null,
        created_at: new Date().toISOString(),
      },
      ...prev,
    ])

    setPostGirlId('')
    setPostBody('')
    setPostImageUrl('')
  }

  /* =========================
     編集確定
  ========================= */
  const handleUpdate = async () => {
    if (!editing) return

    const res = await fetch(
      `/api/admin/girl-diaries/${editing.id}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: editImageUrl,
          body: editBody || null,
        }),
      }
    )

    if (!res.ok) {
      alert('更新に失敗しました')
      return
    }

    setItems(prev =>
      prev.map(i =>
        i.id === editing.id
          ? { ...i, image_url: editImageUrl, body: editBody }
          : i
      )
    )

    setEditing(null)
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-lg font-bold">写メ日記</h1>

      {/* ===== 投稿 ===== */}
      <div className="border rounded p-4 space-y-3 bg-neutral-50">
        <div className="flex gap-2 items-center">
          <select
            value={postGirlId}
            onChange={e => setPostGirlId(e.target.value)}
            className="border px-2 py-1 rounded"
          >
            <option value="">女の子を選択</option>
            {girls.map(g => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <label className="border px-3 py-1 rounded cursor-pointer bg-white">
            {uploading ? 'アップロード中…' : '画像を選択'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0]
                if (file)
                  uploadImage(file, setPostImageUrl, setUploading)
              }}
            />
          </label>
        </div>

        {postImageUrl && (
          <img
            src={postImageUrl}
            className="w-32 h-32 object-cover rounded border"
          />
        )}

        <textarea
          placeholder="本文（任意）"
          value={postBody}
          onChange={e => setPostBody(e.target.value)}
          className="border px-2 py-1 rounded w-full h-20"
        />

        <button
          onClick={handlePost}
          className="px-4 py-2 bg-blue-600 text-white rounded"
        >
          投稿する
        </button>
      </div>

      {/* ===== 検索 ===== */}
      <input
        type="text"
        value={keyword}
        onChange={e => setKeyword(e.target.value)}
        placeholder="女の子名で検索"
        className="border px-3 py-2 rounded w-64"
      />

      {/* ===== 一覧 ===== */}
      <div className="border rounded overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-neutral-100">
            <tr>
              <th className="p-2 w-10 text-center">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={toggleAll}
                />
              </th>
              <th className="p-2 w-32">投稿日</th>
              <th className="p-2 w-32">女の子名</th>
              <th className="p-2">内容</th>
              <th className="p-2 w-28"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(item => (
              <tr key={item.id} className="border-t">
                <td className="p-2 text-center">
                  <input
                    type="checkbox"
                    checked={checkedIds.has(item.id)}
                    onChange={() => toggleOne(item.id)}
                  />
                </td>
                <td className="p-2">
                  {new Date(item.created_at).toLocaleDateString()}
                </td>
                <td className="p-2">
                  {girlMap.get(item.girl_id) ?? '不明'}
                </td>
                <td className="p-2">
                  <div className="flex gap-2 items-center">
                    <img
                      src={item.image_url}
                      className="w-14 h-14 object-cover rounded border"
                    />
                    <span className="truncate max-w-xs">
                      {item.body ?? '（本文なし）'}
                    </span>
                  </div>
                </td>
                <td className="p-2">
                  <button
                    onClick={() => {
                      setEditing(item)
                      setEditBody(item.body ?? '')
                      setEditImageUrl(item.image_url)
                    }}
                    className="px-3 py-1 bg-orange-500 text-white rounded"
                  >
                    編集
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ===== 編集UI ===== */}
      {editing && (
        <div className="border rounded p-4 bg-neutral-50 space-y-3">
          <h2 className="font-bold">写メ日記 編集</h2>

          <label className="border px-3 py-1 rounded cursor-pointer bg-white inline-block">
            {editUploading ? 'アップロード中…' : '画像を差し替える'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0]
                if (file)
                  uploadImage(
                    file,
                    setEditImageUrl,
                    setEditUploading
                  )
              }}
            />
          </label>

          {editImageUrl && (
            <img
              src={editImageUrl}
              className="w-32 h-32 object-cover rounded border"
            />
          )}

          <textarea
            value={editBody}
            onChange={e => setEditBody(e.target.value)}
            className="border px-2 py-1 rounded w-full h-20"
          />

          <div className="flex gap-2">
            <button
              onClick={handleUpdate}
              className="px-4 py-2 bg-blue-600 text-white rounded"
            >
              更新する
            </button>
            <button
              onClick={() => setEditing(null)}
              className="px-4 py-2 bg-neutral-300 rounded"
            >
              キャンセル
            </button>
          </div>
        </div>
      )}

      {/* ===== 削除確定 ===== */}
      <div className="flex justify-end">
        <button
          onClick={handleBulkDelete}
          disabled={checkedIds.size === 0}
          className="px-5 py-2 bg-red-600 text-white rounded disabled:opacity-40"
        >
          削除確定
        </button>
      </div>
    </div>
  )
}
