// app/admin/(protected)/courses-options/extensions/ExtensionRow.tsx
'use client'

import { useEffect, useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { Extension } from '../hooks/useExtensions'

export default function ExtensionRow({
  extension,
  onChange,
  onDeactivate,
}: {
  extension: Extension
  onChange: (e: Extension) => void
  onDeactivate: (id: string) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: extension.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const [name, setName] = useState(extension.name)
  const [duration, setDuration] = useState<number | ''>(extension.duration_minutes ?? '')
  const [price, setPrice] = useState<number | ''>(extension.price ?? '')

  useEffect(() => {
    setName(extension.name)
    setDuration(extension.duration_minutes ?? '')
    setPrice(extension.price ?? '')
  }, [extension.id]) // 行が変わったら初期化

  const save = () => {
    onChange({
      ...extension,
      name: name.trim(),
      duration_minutes: duration === '' ? null : Number(duration),
      price: price === '' ? null : Number(price),
      is_active: true,
    })
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 p-3 bg-white border rounded mb-2"
    >
      <span className="cursor-grab select-none" {...attributes} {...listeners}>
        ☰
      </span>

      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="border px-2 py-1 text-sm rounded w-40"
        placeholder="延長名"
      />

      <div className="flex items-center gap-1">
        <input
          type="number"
          value={duration}
          onChange={(e) => setDuration(e.target.value === '' ? '' : Number(e.target.value))}
          className="border px-2 py-1 text-sm rounded w-24"
          placeholder="分"
        />
        <span className="text-sm text-gray-500">分</span>
      </div>

      <div className="flex items-center gap-1">
        <input
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value === '' ? '' : Number(e.target.value))}
          className="border px-2 py-1 text-sm rounded w-28"
          placeholder="金額"
        />
        <span className="text-sm text-gray-500">円</span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button onClick={save} className="px-3 py-1 bg-black text-white text-sm rounded">
          保存
        </button>
        <button
          onClick={() => onDeactivate(extension.id)}
          className="px-3 py-1 bg-red-500 text-white text-sm rounded"
        >
          削除
        </button>
      </div>
    </div>
  )
}