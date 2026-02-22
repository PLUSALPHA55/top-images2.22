// src/lib/external-media/index.ts

import { diaryPosters } from './registry'
import { shiftPosters } from './shiftRegistry'

type ExternalSyncJob = {
  id: string
  shop_id: string
  girl_id: string | null
  target_id: string
  external_media_id: string | null
  target_type: 'diary' | 'shift'
}

/**
 * 外部連携ジョブの唯一の実行入口
 * - API はこの関数だけ呼ぶ
 * - 媒体追加・種類追加でも API は触らない
 */
export async function executeExternalJob(job: ExternalSyncJob) {
  if (job.target_type === 'diary') {
    return executeExternalDiaryJob(job)
  }

  if (job.target_type === 'shift') {
    return executeExternalShiftJob(job)
  }

  // 将来拡張用（安全）
  return
}

/* -------------------------
 * diary（写メ日記）
 * ------------------------- */
async function executeExternalDiaryJob(job: ExternalSyncJob) {
  const mediaKey = job.external_media_id ?? ''
  const poster = diaryPosters[mediaKey]

  if (!poster) return

  const girlId = job.girl_id
  if (!girlId) return

  await poster({
    shopId: job.shop_id,
    girlId,
    diaryId: job.target_id,
  })
}

/* -------------------------
 * shift（シフト）
 * ------------------------- */
async function executeExternalShiftJob(job: ExternalSyncJob) {
  const mediaKey = job.external_media_id ?? ''
  const poster = shiftPosters[mediaKey]

  if (!poster) return

  await poster({
    shopId: job.shop_id,
    shiftId: job.target_id,
  })
}
