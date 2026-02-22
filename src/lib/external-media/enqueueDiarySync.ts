import { createClient } from '@/lib/supabase/server'

type EnqueueParams = {
  shopId: string
  diaryId: string
  girlId: string
}

export async function enqueueDiarySync(params: EnqueueParams) {
  const supabase = createClient()

  try {
    // 店舗でONになっている外部媒体だけ取得
    const { data: medias } = await supabase
      .from('shop_external_media_settings')
      .select('external_media_id')
      .eq('shop_id', params.shopId)
      .eq('is_enabled', true)

    if (!medias || medias.length === 0) return

    // 媒体ごとに即時ジョブ作成
    for (const m of medias) {
      await supabase.from('external_sync_jobs').insert({
        shop_id: params.shopId,
        external_media_id: m.external_media_id,
        target_type: 'diary',
        target_id: params.diaryId,
        status: 'queued',
        requested_by_type: 'system',
      })
    }
  } catch (e) {
    // 失敗しても何もしない（写メ日記は成功扱い）
    console.error('[enqueueDiarySync]', e)
  }
}
