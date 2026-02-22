// src/lib/dtr/logDtrView.ts
'use server'

import { createClient } from '@/lib/supabase/server'

export async function logDtrView(input: {
  shop_id: string
  dtr_key: string
  resolved_key: string
  priority: number
  ab_group?: string | null
  user_type?: string
  weather?: string
  area?: string
}) {
  const supabase = createClient()

  await supabase.from('dtr_view_logs').insert({
    shop_id: input.shop_id,
    dtr_key: input.dtr_key,
    resolved_key: input.resolved_key,
    priority: input.priority,
    ab_group: input.ab_group ?? null,
    user_type: input.user_type ?? null,
    weather: input.weather ?? null,
    area: input.area ?? null,
  })
}
