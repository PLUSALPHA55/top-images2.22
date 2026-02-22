'use client'

import { useState, useCallback } from 'react'
import { v4 as uuidv4 } from 'uuid'
import { createClient } from '@/lib/supabase/client'

/**
 * 画像1枚分のUI用型
 * DB保存用の payload とは分離している（重要）
 */
export type GirlImage = {
  id: string
  image_url: string
  sort_order: number
  file?: File
  previewUrl?: string
  status: 'existing' | 'new' | 'remove'
}

type InitialImage = {
  id: string
  image_url: string
  sort_order: number
}

const BUCKET_NAME = 'girl-images' // 🔒 恒久固定

export function useGirlImages(initialImages: InitialImage[]) {
  const supabase = createClient()

  /**
   * 初期化
   * 既存画像は必ず status: 'existing' を付与
   */
  const [images, setImages] = useState<GirlImage[]>(
    (initialImages ?? []).map((img, idx) => ({
      id: img.id ?? uuidv4(),
      image_url: img.image_url,
      sort_order: img.sort_order ?? idx,
      status: 'existing',
    }))
  )

  /**
   * ファイル追加
   */
  const addFiles = useCallback((files: FileList) => {
    const added: GirlImage[] = Array.from(files).map((file, idx) => ({
      id: `new-${uuidv4()}`,
      image_url: '',
      file,
      previewUrl: URL.createObjectURL(file),
      sort_order: images.length + idx,
      status: 'new',
    }))

    setImages(prev => [...prev, ...added])
  }, [images.length])

  /**
   * 削除（論理削除）
   */
  const remove = useCallback((id: string) => {
    setImages(prev =>
      prev.map(img =>
        img.id === id ? { ...img, status: 'remove' } : img
      )
    )
  }, [])

  /**
   * 並び替え（remove を除外して計算）
   */
  const reorder = useCallback((from: number, to: number) => {
    setImages(prev => {
      const active = prev.filter(i => i.status !== 'remove')
      const removed = prev.filter(i => i.status === 'remove')

      const moved = [...active]
      const [target] = moved.splice(from, 1)
      moved.splice(to, 0, target)

      const reordered = moved.map((img, idx) => ({
        ...img,
        sort_order: idx,
      }))

      return [...reordered, ...removed]
    })
  }, [])

  /**
   * upload → publicUrl 取得 → DB保存用payload生成
   */
  const uploadAndGetPayload = async (): Promise<
    { image_url: string; sort_order: number }[]
  > => {
    const results = await Promise.all(
      images.map(async img => {
        // 削除は無視（API側で soft-delete）
        if (img.status === 'remove') return null

        // 既存画像はそのまま
        if (img.status === 'existing') {
          return {
            image_url: img.image_url,
            sort_order: img.sort_order,
          }
        }

        // new だが file が無いのは異常
        if (!img.file) return null

        const ext = img.file.name.split('.').pop()
        const fileName = `${uuidv4()}.${ext}`
        const path = `girls/${fileName}`

        const { error } = await supabase
          .storage
          .from(BUCKET_NAME)
          .upload(path, img.file, {
            upsert: false,
          })

        if (error) {
          throw error
        }

        const { data } = supabase
          .storage
          .from(BUCKET_NAME)
          .getPublicUrl(path)

        return {
          image_url: data.publicUrl,
          sort_order: img.sort_order,
        }
      })
    )

    return results.filter(
      (v): v is { image_url: string; sort_order: number } => v !== null
    )
  }

  return {
    images,
    addFiles,
    remove,
    reorder,
    uploadAndGetPayload,
  }
}