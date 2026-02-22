'use client'

import { useTransition, useState } from 'react'
import { toggleDtrActive } from './actions'


type Row = {
  id: string
  shop_id: string
  dtr_key: string
  h1: string
  sub: string
  cta: string
  is_active: boolean
  created_at: string
}

export default function DtrTable({ rows }: { rows: Row[] }) {
  const [pending, startTransition] = useTransition()
  const [localRows, setLocalRows] = useState<Row[]>(rows)

  const onToggle = (row: Row) => {
    // 楽観的更新（即UI反映）
    setLocalRows(prev =>
      prev.map(r =>
        r.id === row.id ? { ...r, is_active: !r.is_active } : r
      )
    )

    startTransition(async () => {
      try {
        await toggleDtrActive({
          id: row.id,
          isActive: !row.is_active,
        })
      } catch (e) {
        // ロールバック（失敗時）
        setLocalRows(prev =>
          prev.map(r =>
            r.id === row.id ? { ...r, is_active: row.is_active } : r
          )
        )
        console.error(e)
        alert('更新に失敗しました。もう一度お試しください。')
      }
    })
  }

  return (
    <table border={1} cellPadding={8}>
      <thead>
        <tr>
          <th>有効</th>
          <th>shop_id</th>
          <th>dtr_key</th>
          <th>h1</th>
          <th>sub</th>
          <th>cta</th>
          <th>作成日</th>
        </tr>
      </thead>
      <tbody>
        {localRows.map((r) => (
          <tr
            key={r.id}
            style={{ opacity: pending ? 0.6 : 1 }}
          >
            <td>
              <input
                type="checkbox"
                checked={r.is_active}
                disabled={pending}
                onChange={() => onToggle(r)}
              />
            </td>
            <td>{r.shop_id}</td>
            <td>{r.dtr_key}</td>
            <td>{r.h1}</td>
            <td>{r.sub}</td>
            <td>{r.cta}</td>
            <td>{new Date(r.created_at).toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
