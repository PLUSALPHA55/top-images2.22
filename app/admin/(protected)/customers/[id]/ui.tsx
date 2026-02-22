'use client'

import { useEffect, useState } from 'react'

type Customer = {
  id: string
  name: string | null
  phone: string | null
  memo: string | null
  created_at?: string | null
}

type Reservation = {
  id: string
  start_at: string
  end_at: string
  status: string
}

type CustomerNg = {
  id: string
  ng_type: 'ng' | 'warning'
  reason: string
  created_at: string
}

export default function CustomerDetailClient({ id }: { id: string }) {
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [memo, setMemo] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loadingReservations, setLoadingReservations] = useState(true)

  const [ngItems, setNgItems] = useState<CustomerNg[]>([])
  const [ngType, setNgType] = useState<'ng' | 'warning'>('warning')
  const [ngReason, setNgReason] = useState('')

  /* =========================
     顧客基本情報取得
     ========================= */
  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true)
        setError(null)

        const res = await fetch(`/api/admin/customers/${id}`, {
          cache: 'no-store',
        })

        if (!res.ok) {
          const j = await res.json().catch(() => null)
          throw new Error(j?.error ?? 'failed')
        }

        const json = (await res.json()) as { customer: Customer }
        setCustomer(json.customer)
        setMemo(json.customer.memo ?? '')
      } catch (e) {
        setError(e instanceof Error ? e.message : 'failed')
      } finally {
        setLoading(false)
      }
    }

    run()
  }, [id])

  /* =========================
     メモ保存（POST）
     ========================= */
  const saveMemo = async () => {
    try {
      setSaving(true)
      setSaveError(null)
      setSaved(false)

      const res = await fetch(`/api/admin/customers/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memo }),
      })

      if (!res.ok) {
        const j = await res.json().catch(() => null)
        throw new Error(j?.error ?? 'save failed')
      }

      setCustomer((prev) => (prev ? { ...prev, memo } : prev))
      setSaved(true)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'save failed')
    } finally {
      setSaving(false)
    }
  }

  /* =========================
     予約一覧取得
     ========================= */
  useEffect(() => {
    const loadReservations = async () => {
      try {
        setLoadingReservations(true)

        const res = await fetch(
          `/api/admin/reservations?customer_id=${id}`,
          { cache: 'no-store' }
        )

        if (!res.ok) return

        const json = await res.json()
        setReservations(json.items ?? [])
      } finally {
        setLoadingReservations(false)
      }
    }

    loadReservations()
  }, [id])

  /* =========================
     NG / 注意 取得
     ========================= */
  useEffect(() => {
    const loadNg = async () => {
      const res = await fetch(`/api/admin/customers/${id}/ng`, {
        cache: 'no-store',
      })
      if (!res.ok) return
      const json = await res.json()
      setNgItems(json.items ?? [])
    }

    loadNg()
  }, [id])

  const addNg = async () => {
    if (!ngReason.trim()) {
      alert('理由を入力してください')
      return
    }

    const res = await fetch(`/api/admin/customers/${id}/ng`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ng_type: ngType,
        reason: ngReason,
      }),
    })

    if (!res.ok) {
      alert('登録に失敗しました')
      return
    }

    setNgReason('')
    const reload = await fetch(`/api/admin/customers/${id}/ng`, {
      cache: 'no-store',
    })
    const json = await reload.json()
    setNgItems(json.items ?? [])
  }

  const resolveNg = async (ngId: string) => {
    const res = await fetch(`/api/admin/customers/ng/${ngId}/resolve`, {
      method: 'POST',
    })

    if (!res.ok) return

    setNgItems((prev) => prev.filter((x) => x.id !== ngId))
  }

  /* =========================
     表示制御
     ========================= */
  if (loading) return <div className="p-4 text-sm text-gray-500">読み込み中…</div>
  if (error) return <div className="p-4 text-sm text-red-600">{error}</div>
  if (!customer) return <div className="p-4 text-sm">not found</div>

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-lg font-semibold">顧客詳細</h1>

      {/* 顧客基本情報 */}
      <div className="rounded border bg-white p-4 space-y-3">
        <div className="text-sm">
          <div className="text-xs text-gray-500">氏名</div>
          <div className="font-medium">{customer.name ?? '未入力'}</div>
        </div>

        <div className="text-sm">
          <div className="text-xs text-gray-500">電話番号</div>
          <div className="font-medium">{customer.phone ?? '未入力'}</div>
        </div>
      </div>

      {/* メモ編集 */}
      <div className="rounded border bg-white p-4 space-y-2">
        <div className="text-sm font-medium">メモ</div>

        <textarea
          className="w-full rounded border p-2 text-sm"
          rows={4}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
        />

        <div className="flex items-center gap-3">
          <button
            className="rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
            disabled={saving}
            onClick={saveMemo}
          >
            {saving ? '保存中…' : '保存'}
          </button>

          {saved && <span className="text-sm text-green-600">保存しました</span>}
          {saveError && <span className="text-sm text-red-600">{saveError}</span>}
        </div>
      </div>

      {/* NG / 注意 */}
      <div className="rounded border bg-white p-4 space-y-3">
        <div className="text-sm font-medium">NG／注意</div>

        <div className="flex gap-2">
          <select
            className="border rounded p-1 text-sm"
            value={ngType}
            onChange={(e) => setNgType(e.target.value as 'ng' | 'warning')}
          >
            <option value="warning">注意</option>
            <option value="ng">NG</option>
          </select>

          <input
            className="flex-1 border rounded p-1 text-sm"
            placeholder="理由（必須）"
            value={ngReason}
            onChange={(e) => setNgReason(e.target.value)}
          />

          <button
            className="px-3 py-1 bg-black text-white text-sm rounded"
            onClick={addNg}
          >
            追加
          </button>
        </div>

        <ul className="space-y-2">
          {ngItems.map((n) => (
            <li key={n.id} className="border rounded p-2 text-sm">
              <div className="font-medium">
                {n.ng_type === 'ng' ? 'NG' : '注意'}
              </div>
              <div className="text-xs text-gray-600 whitespace-pre-wrap">
                {n.reason}
              </div>
              <button
                className="text-xs text-blue-600 mt-1"
                onClick={() => resolveNg(n.id)}
              >
                解除
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* 予約一覧 */}
      <div className="rounded border bg-white p-4 space-y-2">
        <div className="text-sm font-medium">予約履歴</div>

        {loadingReservations && (
          <div className="text-sm text-gray-500">読み込み中…</div>
        )}

        {!loadingReservations && reservations.length === 0 && (
          <div className="text-sm text-gray-500">予約はありません</div>
        )}

        <ul className="space-y-2">
          {reservations.map((r) => (
            <li
              key={r.id}
              className="rounded border p-2 text-sm hover:bg-gray-50 cursor-pointer"
              onClick={() => {
                location.href = `/admin/reservations/${r.id}`
              }}
            >
              <div className="font-medium">
                {new Date(r.start_at).toLocaleString()}
              </div>
              <div className="text-xs text-gray-500">
                ステータス：{r.status}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
