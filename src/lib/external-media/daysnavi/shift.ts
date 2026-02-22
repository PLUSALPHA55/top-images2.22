import { createClient } from '@/lib/supabase/server'

export async function postShiftToDaysNavi(payload: {
  shopId: string
  shiftId: string
}) {
  const supabase = createClient()

  /**
   * ① Shiftle のシフト取得
   */
  const { data: shift } = await supabase
    .from('shifts')
    .select('*')
    .eq('id', payload.shiftId)
    .single()

  if (!shift) throw new Error('shift not found')

  /**
   * ② girl_rid 取得（店舗責任）
   */
  const { data: setting } = await supabase
    .from('shop_external_media_settings')
    .select('external_identifier')
    .eq('shop_id', payload.shopId)
    .eq('external_media_key', 'daysnavi')
    .single()

  if (!setting?.external_identifier) {
    throw new Error('daysnavi girl_rid not found')
  }

  const girlRid = setting.external_identifier

  /**
   * ③ 反映URL（※後で確認）
   */
  const postUrl =
    `https://girls.daysnavi.info/g/shift.php?girl_rid=${girlRid}`

  /**
   * ④ POST（時間帯を反映）
   */
  const res = await fetch(postUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      date: shift.work_date,
      start: shift.start_time,
      end: shift.end_time,
    }),
  })

  if (!res.ok) {
    throw new Error(`DaysNavi shift post failed: ${res.status}`)
  }
}
