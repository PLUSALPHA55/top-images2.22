// external-rpa/types.ts
export type ShiftStatus = 'working' | 'off'

export type RawShift = {
  date: string          // YYYY-MM-DD
  start?: string | null // HH:mm
  end?: string | null   // HH:mm
  status: ShiftStatus
}

export type NormalizedShift = {
  date: string
  start: string
  end: string
}

export type NormalizeResult = {
  apply: NormalizedShift[]   // 媒体に反映するもの
  skipped: string[]          // 未出勤で触らなかった日
}
