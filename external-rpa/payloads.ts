// external-rpa/payloads.ts
export type DaysnaviShiftPayload = {
  loginEmail: string
  loginPassword: string
  rid: string            // 店舗RID（共通）
  girlNo: string         // キャストごとに異なる
  shifts: {
    date: string         // YYYY-MM-DD
    start: string        // HH:mm
    end: string          // HH:mm
  }[]
}
