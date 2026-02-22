'use client'

import { useEffect, useMemo, useState } from 'react'
import type { DisplayShift } from './ShiftGrid'

type Props = {
  open: boolean
  dateYmd: string
  girlName: string
  shifts: DisplayShift[]
  businessFrom: string
  businessTo: string
  onChange: (next: DisplayShift[]) => void
  onClose: () => void
  onSave: () => void
}

const pad2 = (n: number) => String(n).padStart(2, '0')

function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

// 営業時間に合わせて 30分刻みの候補を生成（翌日跨ぎ対応）
function buildBusinessTimeOptions30(businessFrom: string, businessTo: string): string[] {
  const startMin = toMinutes(businessFrom)
  const endMinRaw = toMinutes(businessTo)

  // 例）10:00 → 04:00 は翌日扱いで +24h
  const endMin = endMinRaw <= startMin ? endMinRaw + 24 * 60 : endMinRaw

  const out: string[] = []
  for (let cur = startMin; cur <= endMin; cur += 30) {
    const m = cur % (24 * 60)
    const h = Math.floor(m / 60)
    const mm = m % 60
    out.push(`${pad2(h)}:${pad2(mm)}`)
  }

  // businessTo が 23:59 みたいな端数運用の場合（必要なときだけ末尾追加）
  if (businessTo === '23:59' && out[out.length - 1] !== '23:59') {
    out.push('23:59')
  }

  return out
}

function isTimeShift(s: DisplayShift | undefined): s is Extract<DisplayShift, { type: 'time' }> {
  return !!s && s.type === 'time'
}
function isHolidayShift(s: DisplayShift | undefined): s is Extract<DisplayShift, { type: 'holiday' }> {
  return !!s && s.type === 'holiday'
}

export default function ShiftEditModal({
  open,
  dateYmd,
  girlName,
  shifts,
  businessFrom,
  businessTo,
  onChange,
  onClose,
  onSave,
}: Props) {
  const TIME_OPTIONS = useMemo(
    () => buildBusinessTimeOptions30(businessFrom, businessTo),
    [businessFrom, businessTo]
  )

  const [start, setStart] = useState(businessFrom || '10:00')
  const [end, setEnd] = useState(businessTo || '04:00')
  const [isHoliday, setIsHoliday] = useState(false)
  const [memo, setMemo] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    const first = shifts[0]

    if (isHolidayShift(first)) {
      setIsHoliday(true)
      setStart(businessFrom || '10:00')
      setEnd(businessTo || '04:00')
      setMemo(first.memo ?? '')
      setError(null)
      return
    }

    if (isTimeShift(first)) {
      setIsHoliday(false)
      setStart(first.start)
      setEnd(first.end)
      setMemo(first.memo ?? '')
      setError(null)
      return
    }

    // 未設定
    setIsHoliday(false)
    setStart(businessFrom || '10:00')
    setEnd(businessTo || '04:00')
    setMemo('')
    setError(null)
  }, [open, shifts, businessFrom, businessTo])

useEffect(() => {
  console.log('businessFrom:', businessFrom)
  console.log('businessTo:', businessTo)
}, [businessFrom, businessTo])

  const emit = (next: DisplayShift[]) => onChange(next)

  // ✅ 日跨ぎOK：start < end を強制しない
  // ❌ ただし「同時刻」だけはNG（0分勤務になる）
  const validateTime = (st: string, ed: string) => {
    if (st === ed) {
      setError('開始と終了を同じにできません')
      return false
    }
    setError(null)
    return true
  }

  const onToggleHoliday = (checked: boolean) => {
    setIsHoliday(checked)
    if (checked) {
      emit([{ type: 'holiday', memo: memo.trim() ? memo : undefined }])
      setError(null)
      return
    }
    const ok = validateTime(start, end)
    if (!ok) return
    emit([{ type: 'time', start, end, memo: memo.trim() ? memo : undefined }])
  }

  const onChangeStart = (v: string) => {
    setStart(v)
    if (isHoliday) return
    const ok = validateTime(v, end)
    if (!ok) return
    emit([{ type: 'time', start: v, end, memo: memo.trim() ? memo : undefined }])
  }

  const onChangeEnd = (v: string) => {
    setEnd(v)
    if (isHoliday) return
    const ok = validateTime(start, v)
    if (!ok) return
    emit([{ type: 'time', start, end: v, memo: memo.trim() ? memo : undefined }])
  }

  const onChangeMemo = (v: string) => {
    setMemo(v)
    const trimmed = v.trim()

    if (isHoliday) {
      emit([{ type: 'holiday', memo: trimmed ? trimmed : undefined }])
      return
    }

    const ok = validateTime(start, end)
    if (!ok) return
    emit([{ type: 'time', start, end, memo: trimmed ? trimmed : undefined }])
  }

  const clearAll = () => {
    setIsHoliday(false)
    setMemo('')
    setError(null)
    emit([])
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      <div className="relative w-[420px] rounded bg-white p-4 shadow-lg">
        <div className="mb-3">
          <div className="text-sm text-gray-600">{dateYmd}</div>
          <div className="text-lg font-semibold">{girlName}</div>
        </div>

        <div className="mb-3">
          <div className="grid grid-cols-[64px_1fr] items-center gap-x-3">
            <div className="text-sm text-gray-700">開始</div>

            <div className="flex items-center gap-2">
              <select
                disabled={isHoliday}
                value={start}
                onChange={(e) => onChangeStart(e.target.value)}
                className="h-8 rounded border border-gray-400 px-2 text-sm disabled:bg-gray-100"
              >
                {TIME_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <span>〜</span>

              <select
                disabled={isHoliday}
                value={end}
                onChange={(e) => onChangeEnd(e.target.value)}
                className="h-8 rounded border border-gray-400 px-2 text-sm disabled:bg-gray-100"
              >
                {TIME_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-2">
            <input
              id="holiday"
              type="checkbox"
              checked={isHoliday}
              onChange={(e) => onToggleHoliday(e.target.checked)}
            />
            <label htmlFor="holiday" className="text-sm">
              休みで登録
            </label>
          </div>

          {error && <div className="mt-2 text-sm text-red-600">{error}</div>}
        </div>

        <div className="mb-4">
          <div className="mb-1 text-sm text-gray-700">メモ</div>
          <textarea
            value={memo}
            onChange={(e) => onChangeMemo(e.target.value)}
            rows={3}
            className="w-full rounded border border-gray-400 px-2 py-2 text-sm"
            placeholder="例：遅め出勤 / 受付注意 など"
          />
          <div className="mt-2">
            <button
              type="button"
              onClick={clearAll}
              className="text-sm text-red-600 hover:underline"
            >
              出勤を解除する
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="h-9 rounded border px-3 text-sm">
            キャンセル
          </button>
          <button
            onClick={onSave}
            disabled={!!error}
            className="h-9 rounded bg-blue-600 px-4 text-sm text-white disabled:opacity-50"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  )
}
