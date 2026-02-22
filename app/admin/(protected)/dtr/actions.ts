'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

/**
 * 有効 / 無効 切り替え（一覧用）
 */
export async function toggleDtrActive(input: {
  id: string
  isActive: boolean
}) {
  const supabase = createClient()

  const { error } = await supabase
    .from('shop_dtr_overrides')
    .update({
      is_active: input.isActive,
    })
    .eq('id', input.id)

  if (error) throw error

  revalidatePath('/admin/dtr')
}

/**
 * DTR 新規作成 / 更新（フォーム用）
 */
export async function saveDtr(input: {
  id?: string
  shop_id: string
  dtr_key: string
  h1: string
  sub: string
  cta: string
  is_active: boolean

  // 拡張項目（priority / AB）
  priority: number
  ab_group: string | null
  ab_weight: number
}) {
  const supabase = createClient()

  if (input.id) {
    // 更新
    const { error } = await supabase
      .from('shop_dtr_overrides')
      .update({
        dtr_key: input.dtr_key,
        h1: input.h1,
        sub: input.sub,
        cta: input.cta,
        is_active: input.is_active,
        priority: input.priority,
        ab_group: input.ab_group,
        ab_weight: input.ab_weight,
      })
      .eq('id', input.id)

    if (error) throw error
  } else {
    // 新規作成
    const { error } = await supabase
      .from('shop_dtr_overrides')
      .insert({
        shop_id: input.shop_id,
        dtr_key: input.dtr_key,
        h1: input.h1,
        sub: input.sub,
        cta: input.cta,
        is_active: input.is_active,
        priority: input.priority,
        ab_group: input.ab_group,
        ab_weight: input.ab_weight,
      })

    if (error) throw error
  }

  revalidatePath('/admin/dtr')
}
