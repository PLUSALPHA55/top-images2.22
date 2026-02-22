// src/lib/dtr/autoOptimizeDtr.ts
'use server'

import { createClient } from '@/lib/supabase/server'

export async function autoOptimizeDtr(shopId: string) {
  const supabase = createClient()

  // ① 勝ちDTR取得
  const { data, error } = await supabase
    .from('dtr_conversion_summary')
    .select('dtr_key, conversion_count')
    .eq('shop_id', shopId)
    .order('conversion_count', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error || !data) return

  // ② priority を最大に
  await supabase
    .from('shop_dtr_overrides')
    .update({ priority: 999 })
    .eq('shop_id', shopId)
    .eq('dtr_key', data.dtr_key)
}
