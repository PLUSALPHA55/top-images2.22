import { shiftPosters } from './shiftRegistry'

type ShiftJob = {
  shop_id: string
  external_media_id: string | null
  target_id: string // shift_id
}

export async function executeExternalShiftJob(job: ShiftJob) {
  const key = job.external_media_id ?? ''
  const poster = shiftPosters[key]

  if (!poster) return

  await poster({
    shopId: job.shop_id,
    shiftId: job.target_id,
  })
}
