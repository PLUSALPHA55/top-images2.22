'use client'

import { useState, useEffect } from 'react'
import { DndContext, closestCenter, DragEndEvent } from '@dnd-kit/core'
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useOptions, ShopOption } from '../hooks/useOptions'

/* =========================================================
   並び替え用アイテム（UIだけ延長と同じに揃える）
========================================================= */
function SortableItem({
  option,
  onSave,
  onDelete,
}: {
  option: ShopOption
  onSave: (payload: any) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: option.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const [name, setName] = useState(option.name)
  const [price, setPrice] = useState(option.price)

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 border rounded-lg p-3 bg-white"
    >
      {/* ドラッグハンドル */}
      <span
        {...attributes}
        {...listeners}
        className="cursor-grab select-none text-gray-400 px-2"
        aria-label="並び替え"
        title="ドラッグで並び替え"
      >
        ☰
      </span>

      {/* 名称 */}
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="flex-1 border px-3 py-2 rounded text-sm bg-white"
        placeholder="オプション名"
      />

      {/* 金額 + 円 */}
      <div className="flex items-center gap-1">
        <input
          type="number"
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
          className="w-28 border px-3 py-2 rounded text-sm text-right bg-white"
          placeholder="0"
        />
        <span className="text-sm text-gray-500">円</span>
      </div>

      {/* 保存 */}
      <button
        onClick={() =>
          onSave({
            id: option.id,
            name,
            price,
            sort_order: option.sort_order,
            is_active: true,
          })
        }
        className="px-4 py-2 text-sm bg-black text-white rounded"
      >
        保存
      </button>

      {/* 削除 */}
      <button
        onClick={() => onDelete(option.id)}
        className="px-4 py-2 text-sm bg-red-500 text-white rounded"
      >
        削除
      </button>
    </div>
  )
}

/* =========================================================
   メイン（UIだけ延長と同じカード構造へ）
========================================================= */
export default function OptionsTab() {
  const { options, saveOption, loading } = useOptions()

  const [items, setItems] = useState<ShopOption[]>([])
  const [newName, setNewName] = useState('')
  const [newPrice, setNewPrice] = useState<number | ''>('')

  /* options が変わったら items 同期 */
  useEffect(() => {
    setItems(options)
  }, [options])

  /* 並び替え */
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = items.findIndex((i) => i.id === active.id)
    const newIndex = items.findIndex((i) => i.id === over.id)

    const newItems = arrayMove(items, oldIndex, newIndex)
    setItems(newItems)

    await fetch('/api/admin/options', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: newItems.map((item, index) => ({
          id: item.id,
          sort_order: index + 1,
        })),
      }),
    })
  }

  /* 削除 */
  const handleDelete = async (id: string) => {
    await saveOption({ id, delete: true })
  }

  /* 新規追加 */
  const handleAdd = async () => {
    if (!newName) return

    await saveOption({
      name: newName,
      price: newPrice === '' ? 0 : newPrice,
      sort_order: items.length + 1,
      is_active: true,
    })

    setNewName('')
    setNewPrice('')
  }

  return (
    <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
      {/* ヘッダー（延長と同じ） */}
      <div className="px-4 py-3 bg-gray-50 border-b flex justify-between items-center">
        <span className="text-sm font-bold text-gray-700">
          店舗専用オプション
        </span>
      </div>

      <div className="p-4 space-y-3">
        {/* 新規追加（延長の「追加」UIと同系統） */}
        <div className="border-dashed border rounded-lg p-3 bg-white">
          <div className="flex items-center gap-3">
            <input
              placeholder="オプション名"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="flex-1 border px-3 py-2 rounded text-sm"
            />

            <div className="flex items-center gap-1">
              <input
                type="number"
                placeholder="0"
                value={newPrice}
                onChange={(e) =>
                  setNewPrice(e.target.value === '' ? '' : Number(e.target.value))
                }
                className="w-28 border px-3 py-2 rounded text-sm text-right"
              />
              <span className="text-sm text-gray-500">円</span>
            </div>

            <button
              onClick={handleAdd}
              className="px-4 py-2 bg-black text-white text-sm rounded"
            >
              追加
            </button>
          </div>
        </div>

        {/* ローディング */}
        {loading && (
          <div className="py-6 text-center">
            <p className="text-sm text-gray-400 animate-pulse">読み込み中...</p>
          </div>
        )}

        {/* 空状態 */}
        {!loading && items.length === 0 && (
          <p className="text-sm text-gray-400 py-4 text-center">
            オプションが登録されていません
          </p>
        )}

        {/* 並び替えリスト */}
        {!loading && items.length > 0 && (
          <div className="space-y-2">
            <DndContext
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={items.map((i) => i.id)}
                strategy={verticalListSortingStrategy}
              >
                {items.map((option) => (
                  <SortableItem
                    key={option.id}
                    option={option}
                    onSave={saveOption}
                    onDelete={handleDelete}
                  />
                ))}
              </SortableContext>
            </DndContext>
          </div>
        )}
      </div>
    </div>
  )
}