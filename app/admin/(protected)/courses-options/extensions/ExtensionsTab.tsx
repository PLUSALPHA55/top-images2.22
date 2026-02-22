// app/admin/(protected)/courses-options/extensions/ExtensionsTab.tsx
'use client'

import { useEffect, useMemo, useState } from 'react'
import { DndContext, closestCenter } from '@dnd-kit/core'
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import ExtensionRow from './ExtensionRow'
import { useExtensions, type Extension } from '../hooks/useExtensions'

export default function ExtensionsTab() {
  const {
    extensions,
    setExtensions,
    saveExtension,
    reorderExtensions,
    deleteExtension,
    loading,
  } = useExtensions()

  // 表示用（アクティブのみ）
  const active = useMemo(() => extensions.filter((e) => e.is_active), [extensions])

  // D&D用items（activeだけ並べ替える）
  const [items, setItems] = useState<Extension[]>([])

  useEffect(() => {
    setItems(active)
  }, [active])

  if (loading) {
    return (
      <div className="py-10 text-center">
        <p className="text-sm text-gray-400 animate-pulse">読み込み中...</p>
      </div>
    )
  }

  const handleDragEnd = async (event: any) => {
    const { active: a, over } = event
    if (!over) return
    if (a.id === over.id) return

    const oldIndex = items.findIndex((i) => i.id === a.id)
    const newIndex = items.findIndex((i) => i.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return

    const newItems = arrayMove(items, oldIndex, newIndex)
    setItems(newItems)

    // sort_orderを 1..n で振り直し
    const patchItems = newItems.map((it, idx) => ({ id: it.id, sort_order: idx + 1 }))

    // UI即時反映（extensions本体にも反映）
    setExtensions((prev) => {
      const map = new Map(patchItems.map((x) => [x.id, x.sort_order]))
      return prev.map((e) => (map.has(e.id) ? { ...e, sort_order: map.get(e.id)! } : e))
    })

    try {
      await reorderExtensions(patchItems)
    } catch (e) {
      console.error(e)
    }
  }

  const onChange = async (updated: Extension) => {
    // ローカル反映
    setExtensions((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
    try {
      await saveExtension(updated)
    } catch (e) {
      console.error(e)
    }
  }

  const onDeactivate = async (id: string) => {
    try {
      await deleteExtension(id) // is_active=false
    } catch (e) {
      console.error(e)
    }
  }

  const addExtension = async () => {
    const nextSort =
      items.length > 0 ? Math.max(...items.map((e) => e.sort_order ?? 0)) + 1 : 1

    try {
      await saveExtension({
        name: '延長',
        duration_minutes: 30,
        price: 0,
        sort_order: nextSort,
        is_active: true,
      })
    } catch (e) {
      console.error(e)
    }
  }

  return (
    <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 border-b flex justify-between items-center">
        <span className="text-sm font-bold text-gray-700">延長設定</span>
      </div>

      <div className="p-4 space-y-1">
        {items.length === 0 ? (
          <p className="text-sm text-gray-400 py-4 text-center">延長が登録されていません</p>
        ) : (
          <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              {items.map((extension) => (
                <ExtensionRow
                  key={extension.id}
                  extension={extension}
                  onChange={onChange}
                  onDeactivate={onDeactivate}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}

        <div className="pt-4">
          <button
            onClick={addExtension}
            className="w-full py-2 border-2 border-dashed border-gray-200 rounded-md text-sm text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all flex items-center justify-center gap-1"
          >
            <span className="text-lg">+</span> 延長を追加する
          </button>
        </div>
      </div>
    </div>
  )
}