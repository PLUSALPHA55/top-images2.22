// app/shops/[shop_id]/reserve/actions.ts
'use server'

import { createClient } from '@/lib/supabase/server'

export async function createReservation(formData: FormData) {
  const supabase = createClient()

  const shopId = formData.get('shop_id')
  const courseId = formData.get('course_id')
  const startAt = formData.get('start_at')
  const dtrKey = formData.get('dtr_key')

  if (
    typeof shopId !== 'string' ||
    typeof courseId !== 'string' ||
    typeof startAt !== 'string'
  ) {
    throw new Error('invalid form data')
  }

  const { error } = await supabase
    .from('reservations')
    .insert({
      shop_id: shopId,
      course_id: courseId,
      start_at: startAt,
      dtr_key: typeof dtrKey === 'string' ? dtrKey : null,
    })

  if (error) {
    console.error('[createReservation]', error)
    throw new Error('failed to create reservation')
  }
}
