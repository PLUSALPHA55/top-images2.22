import { createClient } from '@/lib/supabase/server'

type Payload = {
  shopId: string
  girlId: string
  diaryId: string
}

export async function postDiaryToDaysNavi(payload: Payload) {
  const supabase = createClient()

  /**
   * ① Shiftle 側の写メ日記を取得
   */
  const { data: diary, error } = await supabase
    .from('girl_diaries')
    .select('title, content, image_urls')
    .eq('id', payload.diaryId)
    .single()

  if (error || !diary) {
    throw new Error('Diary not found')
  }

  /**
   * ② 店舗 × 媒体設定（girl_rid）を取得
   * ※ girl_rid は店舗責任・運営非関与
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
   * ③ 投稿先URL（キャスト専用・ログイン不要）
   */
  const postUrl = `https://girls.daysnavi.info/g/girls.php?girl_rid=${girlRid}`

  /**
   * ④ multipart/form-data 構築
   */
  const form = new FormData()
  form.append('title', diary.title ?? '')
  form.append('content', diary.content ?? '')

  /**
   * ⑤ 画像は「1枚ずつ」安全に追加
   * - 失敗した画像はスキップ
   * - 全滅でも本文だけで投稿続行
   */
  if (Array.isArray(diary.image_urls)) {
    for (const url of diary.image_urls) {
      try {
        const res = await fetch(url)
        if (!res.ok) {
          console.warn('[DaysNavi][image fetch failed]', url, res.status)
          continue
        }

        const blob = await res.blob()

        // ファイル名が必要な媒体対策（念のため）
        const filename =
          url.split('/').pop() || `image-${Date.now()}.jpg`

        form.append('images[]', blob, filename)
      } catch (e) {
        console.warn('[DaysNavi][image append failed]', url, e)
        continue
      }
    }
  }

  /**
   * ⑥ POST（ログイン不要）
   * ※ ここだけは失敗したら throw（ジョブ失敗）
   */
  const res = await fetch(postUrl, {
    method: 'POST',
    body: form,
  })

  if (!res.ok) {
    throw new Error(`DaysNavi post failed: ${res.status}`)
  }

  return
}
