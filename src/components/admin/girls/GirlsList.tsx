'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { AdminGirl } from '@/types/admin/girls'
import {
  DndContext,
  closestCenter,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  arrayMove,
  rectSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

type GirlWithDetails = AdminGirl & {
  girl_images?: { image_url: string; sort_order: number }[]
  hime_deco_enabled?: boolean
  work_start?: string | null
  work_end?: string | null
}

type Result =
  | { ok: true; data: GirlWithDetails[] }
  | { ok: false; error: string }

function SortableCard({
  girl,
  onEdit,
  onToggleActive,
}: {
  girl: GirlWithDetails
  onEdit: (id: string) => void
  onToggleActive: (id: string, next: boolean) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: girl.id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.8 : 1,
  }

  const displayImage =
    girl.girl_images && girl.girl_images.length > 0
      ? [...girl.girl_images].sort((a, b) => a.sort_order - b.sort_order)[0]
          ?.image_url ?? null
      : null

  const shiftLabel =
    girl.work_start && girl.work_end
      ? `${girl.work_start} 〜 ${girl.work_end}`
      : '－'

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"
    >
      {/* 掲載状態 */}
      <button
        type="button"
        onClick={() => onToggleActive(girl.id, !girl.is_active)}
        className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold text-white z-10 ${
          girl.is_active ? 'bg-[#4fd1c5]' : 'bg-red-500'
        }`}
      >
        {girl.is_active ? '掲載中' : '非掲載'}
      </button>

      {/* 画像（完全固定） */}
      <div
        {...attributes}
        {...listeners}
        className="w-full h-[260px] bg-gray-100 overflow-hidden cursor-grab active:cursor-grabbing"
      >
        {displayImage ? (
          <img
            src={displayImage}
            alt={girl.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 text-xs font-bold">
            NO IMAGE
          </div>
        )}
      </div>

      {/* 情報 */}
      <div className="p-3 text-center">
        <div className="font-bold text-[15px] text-gray-800">
          {girl.name}
        </div>

        <div className="text-xs text-gray-500 mt-1">
          {shiftLabel}
        </div>

        <div className="mt-3 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(girl.id)}
            className="w-[85%] py-1 border border-[#4fd1c5] text-[#4fd1c5] rounded-full text-[11px] font-bold hover:bg-cyan-50"
          >
            プロフィール編集 ＞
          </button>

          <div
            className={`w-[70%] py-1.5 rounded-full text-[10px] font-bold border ${
              girl.hime_deco_enabled
                ? 'bg-[#4fd1c5] text-white border-transparent'
                : 'bg-white text-gray-300 border-gray-200'
            }`}
          >
            姫デコ
          </div>
        </div>
      </div>
    </div>
  )
}

export default function GirlsList({ result }: { result: Result }) {
  const router = useRouter()
  const [girls, setGirls] = useState<GirlWithDetails[]>(
    result.ok ? result.data : []
  )
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  )

  if (!result.ok) {
    return <div className="p-8 text-center text-red-500">{result.error}</div>
  }

  const visibleGirls = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return girls
    return girls.filter((g) => g.name.toLowerCase().includes(q))
  }, [girls, search])

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    setGirls((items) => {
      const oldIndex = items.findIndex((i) => i.id === active.id)
      const newIndex = items.findIndex((i) => i.id === over.id)
      return arrayMove(items, oldIndex, newIndex)
    })
  }

  const saveOrder = async () => {
    setSaving(true)
    try {
      await fetch('/api/admin/girls/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: girls.map((g, index) => ({
            girl_id: g.id,
            sort_order: index + 1,
          })),
        }),
      })
      alert('並び順を保存しました')
    } catch {
      alert('保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (id: string, next: boolean) => {
    try {
      await fetch('/api/admin/girls/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ girl_id: id, is_active: next }),
      })

      setGirls((prev) =>
        prev.map((g) => (g.id === id ? { ...g, is_active: next } : g))
      )
    } catch {
      alert('掲載状態の切替に失敗しました')
    }
  }

  return (
    <div className="p-6 bg-[#f8f9fd] min-h-screen">
      <div className="max-w-[1400px] mx-auto">
        {/* ツールバー */}
        <div className="flex justify-between items-center mb-8 bg-white p-3 rounded-xl shadow-sm border border-gray-100">
          <div className="relative w-72">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="キャストを検索"
              className="w-full pl-9 pr-4 py-1.5 bg-gray-50 rounded-lg text-[13px] focus:ring-1 focus:ring-[#4fd1c5]"
            />
            <span className="absolute left-3 top-2 text-gray-300">🔍</span>
          </div>

          <button
            type="button"
            onClick={saveOrder}
            className="bg-[#4477ff] text-white px-6 py-1.5 rounded-lg font-bold text-[13px]"
          >
            保存
          </button>
        </div>

        {/* 横5完全固定 */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <SortableContext
            items={visibleGirls.map((g) => g.id)}
            strategy={rectSortingStrategy}
          >
            <div className="grid grid-cols-5 gap-6">
              {visibleGirls.map((g) => (
                <SortableCard
                  key={g.id}
                  girl={g}
                  onEdit={(id) => router.push(`/admin/girls/${id}`)}
                  onToggleActive={toggleActive}
                />
              ))}

              {/* 新規登録 */}
              <button
                type="button"
                onClick={() => router.push('/admin/girls/create')}
                className="h-[260px] border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center text-gray-300 hover:border-[#4fd1c5] hover:text-[#4fd1c5] bg-white"
              >
                <div className="text-2xl mb-1">+</div>
                <div className="text-[12px] font-bold">新規登録</div>
              </button>
            </div>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  )
}
