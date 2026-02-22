'use client'

import { useEffect, useState } from 'react'

type ExternalService = {
  service_id: string
  name: string
  is_enabled: boolean
  acknowledged_risk: boolean
  credentials: {
    login?: string
    password?: string
  }
}

export default function ExternalMediaSettingsPage() {
  const [loading, setLoading] = useState(true)
  const [locked, setLocked] = useState(false)
  const [services, setServices] = useState<ExternalService[]>([])
  const [saving, setSaving] = useState(false)

  // 初期取得
  useEffect(() => {
    async function fetchData() {
      setLoading(true)

      const res = await fetch('/api/admin/external-media')
      const json = await res.json()

      setLocked(!json.feature_enabled)
      setServices(json.services || [])
      setLoading(false)
    }

    fetchData()
  }, [])

  const updateService = (
    serviceId: string,
    patch: Partial<ExternalService>
  ) => {
    setServices((prev) =>
      prev.map((s) =>
        s.service_id === serviceId ? { ...s, ...patch } : s
      )
    )
  }

  const save = async () => {
    setSaving(true)

    await fetch('/api/admin/external-media', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ services }),
    })

    alert('保存しました')
    setSaving(false)
  }

  if (loading) return <div>読み込み中...</div>

  return (
    <div style={{ maxWidth: 720 }}>
      <h1>外部媒体連携（写メ日記）</h1>

      {locked && (
        <div style={{ padding: 12, background: '#eee', marginBottom: 16 }}>
          🔒 この機能は現在ご利用いただけません。（上位プラン / オプション）
        </div>
      )}

      {services.map((s) => (
        <div
          key={s.service_id}
          style={{
            border: '1px solid #ccc',
            padding: 12,
            marginBottom: 16,
            opacity: locked ? 0.5 : 1,
          }}
        >
          <h3>{s.name}</h3>

          <label>
            <input
              type="checkbox"
              checked={s.is_enabled}
              disabled={locked}
              onChange={(e) =>
                updateService(s.service_id, {
                  is_enabled: e.target.checked,
                })
              }
            />
            有効にする
          </label>

          <div style={{ marginTop: 8 }}>
            <input
              placeholder="媒体ログインID"
              value={s.credentials.login || ''}
              disabled={locked || !s.is_enabled}
              onChange={(e) =>
                updateService(s.service_id, {
                  credentials: {
                    ...s.credentials,
                    login: e.target.value,
                  },
                })
              }
            />
          </div>

          <div style={{ marginTop: 8 }}>
            <input
              type="password"
              placeholder="媒体パスワード"
              value={s.credentials.password || ''}
              disabled={locked || !s.is_enabled}
              onChange={(e) =>
                updateService(s.service_id, {
                  credentials: {
                    ...s.credentials,
                    password: e.target.value,
                  },
                })
              }
            />
          </div>

          <div style={{ marginTop: 8 }}>
            <label>
              <input
                type="checkbox"
                checked={s.acknowledged_risk}
                disabled={locked || !s.is_enabled}
                onChange={(e) =>
                  updateService(s.service_id, {
                    acknowledged_risk: e.target.checked,
                  })
                }
              />
              規約・BAN等は店舗責任で利用します
            </label>
          </div>
        </div>
      ))}

      <button onClick={save} disabled={saving || locked}>
        保存する
      </button>
    </div>
  )
}
