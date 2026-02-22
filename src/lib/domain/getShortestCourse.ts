import type { SupabaseClient } from '@supabase/supabase-js'

export async function getShortestCourseMinutes(
  supabase: SupabaseClient,
  shopId?: string
): Promise<number> {
  const fallback = 50

  if (!shopId) return fallback

  const { data, error } = await supabase
    .from('shop_settings')
    .select('min_course_minutes')
    .eq('shop_id', shopId)
    .maybeSingle()

  if (error) {
    console.error('[GET_SHORTEST_COURSE_ERROR]', error)
    return fallback
  }

  const v = data?.min_course_minutes
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
    return v
  }

  return fallback
}
