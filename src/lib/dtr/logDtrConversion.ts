// src/lib/dtr/logDtrConversion.ts
'use server'

import { createClient } from '@/lib/supabase/server'

export async function logDtrConversion(input: {
  shopId: string
  reservationId: string
  dtrKey: string
}) {
  const supabase = createClient()

  const { error } = await supabase
    .from('dtr_conversion_logs')
    .insert({
      shop_id: input.shopId,
      reservation_id: input.reservationId,
      dtr_key: input.dtrKey,
    })

  if (error) {
    console.error('[DTR CV LOG ERROR]', error)
  }
}
