'use client'

export type EditShift =
  | { type: 'time'; start: string; end: string; memo?: string }
  | { type: 'holiday'; memo?: string }

export type SaveShiftResult =
  | { ok: true }
  | { ok: false; error: string }

type SaveShiftParams = {
  girlId: string
  dateYmd: string
  editedShifts: EditShift[] // 1日1枠：先頭のみ
}

export function useSaveShifts() {
  const save = async (params: SaveShiftParams): Promise<SaveShiftResult> => {
    try {
      const res = await fetch('/api/admin/shifts/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify(params),
      })

      if (!res.ok) {
        return { ok: false, error: '保存に失敗しました' }
      }
      return { ok: true }
    } catch {
      return { ok: false, error: '通信エラーが発生しました' }
    }
  }

  return { save }
}
