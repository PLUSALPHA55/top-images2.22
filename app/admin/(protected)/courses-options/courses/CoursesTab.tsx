'use client'

import { useMemo } from 'react'
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

import CourseRow from './CourseRow'
import { useCourses, Course } from '../hooks/useCourses'

type CourseClient = Course & { temp_id?: string }

function makeTempId() {
  // ブラウザのみ。古い環境でも落ちないようにフォールバック
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `tmp_${Date.now()}_${Math.random().toString(16).slice(2)}`
}

function getKey(c: CourseClient) {
  return c.id ?? c.temp_id ?? `fallback_${c.sort_order}_${c.duration_minutes}_${c.base_price}`
}

export default function CoursesTab() {
  const { courses, setCourses, saveCourses, loading } = useCourses()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  )

  const list: CourseClient[] = useMemo(() => {
    // useCoursesのCourse[]をそのまま扱う（temp_idは追加行だけに付ける）
    return courses as CourseClient[]
  }, [courses])

  const dndItems = useMemo(() => list.map((c) => getKey(c)), [list])

  if (loading) {
    return (
      <div className="py-10 text-center">
        <p className="text-sm text-gray-400 animate-pulse">読み込み中...</p>
      </div>
    )
  }

  /* =========================
     更新（id or temp_id で確実に特定）
  ========================= */
  const updateCourse = (updated: CourseClient) => {
    const key = getKey(updated)
    setCourses((prev) =>
      (prev as CourseClient[]).map((c) => (getKey(c) === key ? updated : c))
    )
  }

  /* =========================
     削除（id or temp_id）
  ========================= */
  const deactivateCourse = (target: CourseClient) => {
    const key = getKey(target)
    setCourses((prev) => (prev as CourseClient[]).filter((c) => getKey(c) !== key))
  }

  /* =========================
     追加（temp_id を付ける）
  ========================= */
  const addCourse = () => {
    setCourses((prev) => {
      const prevList = prev as CourseClient[]
      const nextSort = prevList.length + 1
      return [
        ...prevList,
        {
          id: undefined,
          temp_id: makeTempId(),
          label: '',
          duration_minutes: 60,
          base_price: 10000,
          sort_order: nextSort,
          is_active: true,
        },
      ]
    })
  }

  /* =========================
     DnD終了 → 並び替え + sort_order 正規化
  ========================= */
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = list.findIndex((c) => getKey(c) === String(active.id))
    const newIndex = list.findIndex((c) => getKey(c) === String(over.id))
    if (oldIndex < 0 || newIndex < 0) return

    const reordered = arrayMove(list, oldIndex, newIndex).map((c, i) => ({
      ...c,
      sort_order: i + 1,
    }))

    setCourses(reordered as Course[])
  }

  /* =========================
     保存
  ========================= */
  const handleSave = async () => {
    try {
      await saveCourses()
      alert('保存しました')
    } catch (err) {
      console.error(err)
      alert('保存に失敗しました')
    }
  }

  return (
    <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
      {/* ヘッダー */}
      <div className="px-4 py-3 bg-gray-50 border-b flex justify-between items-center">
        <span className="text-sm font-bold text-gray-700">コース設定</span>

        <button
          onClick={handleSave}
          className="px-4 py-1.5 text-xs font-semibold bg-black text-white rounded hover:opacity-80 transition"
        >
          保存
        </button>
      </div>

      {/* 本体 */}
      <div className="p-4 space-y-2">
        {list.length === 0 ? (
          <p className="text-sm text-gray-400 py-4 text-center">コースが登録されていません</p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={dndItems} strategy={verticalListSortingStrategy}>
              {list.map((course) => (
                <SortableCourseRow
                  key={getKey(course)}
                  dndId={getKey(course)}
                  course={course}
                  onChange={updateCourse}
                  onDeactivate={deactivateCourse}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}

        {/* 追加 */}
        <div className="pt-4">
          <button
            onClick={addCourse}
            className="w-full py-2 border-2 border-dashed border-gray-200 rounded-md text-sm text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all flex items-center justify-center gap-1"
          >
            <span className="text-lg">+</span>
            コースを追加する
          </button>
        </div>
      </div>
    </div>
  )
}

/* =========================
   重要：listeners は「行全体」ではなく「ハンドル」にだけ付ける
========================= */
function SortableCourseRow({
  dndId,
  course,
  onChange,
  onDeactivate,
}: {
  dndId: string
  course: CourseClient
  onChange: (c: CourseClient) => void
  onDeactivate: (c: CourseClient) => void
}) {
  const { setNodeRef, transform, transition, attributes, listeners, isDragging } =
    useSortable({ id: dndId })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.85 : 1,
  }

  return (
    <div ref={setNodeRef} style={style}>
      <CourseRow
        course={course}
        onChange={onChange}
        onDeactivate={onDeactivate}
        dragHandleProps={{ ...attributes, ...listeners }}
      />
    </div>
  )
}