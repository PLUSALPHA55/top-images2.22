'use client'

import type { Course } from '../hooks/useCourses'

type CourseClient = Course & { temp_id?: string }

type Props = {
  course: CourseClient
  onChange: (course: CourseClient) => void
  onDeactivate: (course: CourseClient) => void
  dragHandleProps?: React.HTMLAttributes<HTMLButtonElement>
}

export default function CourseRow({
  course,
  onChange,
  onDeactivate,
  dragHandleProps,
}: Props) {
  return (
    <div className="flex items-center gap-3 py-2 border border-gray-100 rounded-md px-3 bg-white">
      {/* DnDハンドル（ここだけドラッグ） */}
      <button
        type="button"
        className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-700 cursor-grab active:cursor-grabbing"
        {...dragHandleProps}
        aria-label="並び替え"
      >
        ≡
      </button>

      {/* ラベル（例：【WEB限定】） */}
      <input
        type="text"
        className="w-44 border rounded px-2 py-1.5 text-sm focus:ring-1 focus:ring-black outline-none"
        placeholder="例：WEB限定"
        value={course.label ?? ''}
        onChange={(e) =>
          onChange({
            ...course,
            label: e.target.value,
          })
        }
      />

      {/* 分数 */}
      <div className="flex items-center gap-2">
        <input
          type="number"
          className="w-20 border rounded px-2 py-1.5 text-sm font-mono focus:ring-1 focus:ring-black outline-none"
          value={course.duration_minutes}
          onChange={(e) =>
            onChange({
              ...course,
              duration_minutes: Number(e.target.value),
            })
          }
        />
        <span className="text-sm text-gray-500">分</span>
      </div>

      {/* 料金 */}
      <div className="flex items-center gap-2">
        <div className="relative">
          <span className="absolute left-2 top-2 text-gray-400 text-sm">¥</span>
          <input
            type="number"
            className="w-32 border rounded pl-6 pr-2 py-1.5 text-sm font-mono focus:ring-1 focus:ring-black outline-none"
            value={course.base_price}
            onChange={(e) =>
              onChange({
                ...course,
                base_price: Number(e.target.value),
              })
            }
          />
        </div>
      </div>

      {/* 削除（クリックがDnDに吸われないよう stopPropagation） */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onDeactivate(course)
        }}
        className="ml-auto text-xs text-red-400 hover:text-red-600 transition"
      >
        削除
      </button>
    </div>
  )
}