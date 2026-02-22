'use client'

import { useEffect, useState, useTransition } from 'react'
import { saveDtr } from './actions'
import { buildDtrKey } from '@/lib/dtr/buildDtrKey'

type Props = {
  initial?: {
    id?: string
    shop_id: string
    dtr_key?: string
    h1: string
    sub: string
    cta: string
    is_active: boolean
    priority?: number
    ab_group?: string | null
    ab_weight?: number | null
  }
}

export default function DtrForm({ initial }: Props) {
  const [pending, startTransition] = useTransition()

  const [weather, setWeather] = useState<'rain' | 'typhoon' | ''>('')
  const [area, setArea] = useState<'downtown' | 'suburb' | ''>('')
  const [user, setUser] = useState<'first' | 'repeat' | ''>('')

  const dtrKey = buildDtrKey({
    weather: weather || undefined,
    area: area || undefined,
    user: user || undefined,
  })

  const onSubmit = () => {
    startTransition(async () => {
      await saveDtr({
        id: initial?.id,
        shop_id: initial?.shop_id ?? '',
        dtr_key: dtrKey,
        h1: initial?.h1 ?? '',
        sub: initial?.sub ?? '',
        cta: initial?.cta ?? '',
        is_active: initial?.is_active ?? true,
        priority: initial?.priority ?? 0,
        ab_group: initial?.ab_group ?? null,
        ab_weight: initial?.ab_weight ?? 100,
      })
      alert('保存しました')
    })
  }

  return (
    <div style={{ border: '1px solid #ddd', padding: 16 }}>
      <h3>DTR 新規追加</h3>

      {/* 条件選択 */}
      <div>
        <label>Weather:</label>
        <select value={weather} onChange={e => setWeather(e.target.value as any)}>
          <option value="">-</option>
          <option value="rain">雨</option>
          <option value="typhoon">台風</option>
        </select>
      </div>

      <div>
        <label>Area:</label>
        <select value={area} onChange={e => setArea(e.target.value as any)}>
          <option value="">-</option>
          <option value="downtown">繁華街</option>
          <option value="suburb">郊外</option>
        </select>
      </div>

      <div>
        <label>User:</label>
        <select value={user} onChange={e => setUser(e.target.value as any)}>
          <option value="">-</option>
          <option value="first">新規</option>
          <option value="repeat">リピーター</option>
        </select>
      </div>

      {/* 自動生成 key */}
      <div style={{ marginTop: 8 }}>
        <label>DTR key（自動生成）</label>
        <input value={dtrKey} readOnly style={{ width: '100%' }} />
      </div>

      <button disabled={pending} onClick={onSubmit}>
        保存
      </button>
    </div>
  )
}
