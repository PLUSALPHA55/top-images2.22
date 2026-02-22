// src/lib/external-media/registry.ts

import { postDiaryToEstedama } from './estedama'
import { postDiaryToDaysNavi } from './daysnavi/diary'

// 写メ日記「投稿」アダプタ登録マップ
export const diaryPosters: Record<
  string,
  (payload: { shopId: string; girlId: string; diaryId: string }) => Promise<void>
> = {
  // external_services.key と一致させる（重要）
  estedama: postDiaryToEstedama,
  daysnavi: postDiaryToDaysNavi,
}
