import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { enqueueDiarySync } from '@/lib/external-media/enqueueDiarySync'

export async function POST(req: Request) {
  const supabase = createClient()
  const body = await req.json()

  const {
    shop_id,
    girl_id,
    title,
    content,
    image_urls,
  } = body

  /**
   * ===============================
   * ① 写メ日記を保存（既存ロジック）
   * ===============================
   */
  const { data: diary, error } = await supabase
    .from('girl_diaries')
    .insert({
      shop_id,
      girl_id,
      title,
      content,
      image_urls,
    })
    .select()
    .single()

  if (error || !diary) {
    return NextResponse.json(
      { error: 'failed to create diary' },
      { status: 500 }
    )
  }

  /**
   * ==================================================
   * ② 【最重要】投稿成功フック（即時・失敗無視）
   * ==================================================
   */
  try {
    await enqueueDiarySync({
      shopId: shop_id,
      diaryId: diary.id,
      girlId: girl_id,
    })
  } catch (e) {
    // ❗ 絶対に throw しない
    // 外部媒体失敗でも「写メ日記投稿」は成功扱い
    console.error('[diary enqueue failed]', e)
  }

  /**
   * ===============================
   * ③ 正常終了レスポンス
   * ===============================
   */
  return NextResponse.json({
    ok: true,
    diary,
  })
}
