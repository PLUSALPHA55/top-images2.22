'use client'

import { useEffect, useState } from 'react'

export type Course = {
  id?: string
  duration_minutes: number
  base_price: number
  sort_order: number
  is_active: boolean
  label?: string
}

export function useCourses() {
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)

  /* =========================
     初期取得
  ========================= */
  const fetchCourses = async () => {
    try {
      const res = await fetch('/api/admin/courses')
      const data = await res.json()

      if (Array.isArray(data)) {
        setCourses(data)
      } else {
        setCourses([])
      }
    } catch (err) {
      console.error(err)
      setCourses([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCourses()
  }, [])

  /* =========================
     一括保存（完全同期型）
  ========================= */
  const saveCourses = async (): Promise<void> => {
    // sort_orderを必ず正規化
    const normalized = courses.map((c, index) => ({
      ...c,
      sort_order: index + 1,
      label: c.label ?? '',
      is_active: true,
    }))

    const res = await fetch('/api/admin/courses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalized),
    })

    if (!res.ok) {
      throw new Error('保存に失敗しました')
    }

    // DBを正にする
    await fetchCourses()
  }

  return {
    courses,
    setCourses,
    saveCourses,
    loading,
  }
}