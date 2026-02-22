// src/lib/dtr/getShopDtrOverride.ts
import { createClient } from '@/lib/supabase/server'

export async function getShopDtrOverride(
  shopId: string,
  dtrKey: string
) {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('shop_dtr_overrides')
    .select('*')
    .eq('shop_id', shopId)
    .eq('dtr_key', dtrKey)
    .eq('is_active', true)
    .maybeSingle()

  if (error) {
    console.error('DTR override fetch error', error)
    return null
  }

  return data
}
