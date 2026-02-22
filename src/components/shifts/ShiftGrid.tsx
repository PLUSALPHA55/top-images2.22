'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import ShiftCell from './ShiftCell'
import ShiftEditModal from './ShiftEditModal'
import { useSaveShifts } from '@/hooks/admin/shifts/useSaveShifts'

type Shift = {
  id: string
  date: string
  status: 'time' | 'holiday'
  start_at: string | null
  end_at: string | null
  memo: string | null
}

type Girl = {
  id: string
  name: string
  shifts: Shift[]
}

export type DisplayShift =
  | { type: 'time'; start: string; end: string; memo?: string }
  | { type: 'holiday'; memo?: string }

type EditShift =
  | { type: 'time'; start: string; end: string; memo?: string }
  | { type: 'holiday'; memo?: string }

type Props = {
  weekStart: string
  girls: Girl[]
  businessFrom: string
  businessTo: string
  onReload?: () => void
}

const WEEK = ['日', '月', '火', '水', '木', '金', '土']
const pad2 = (n: number) => String(n).padStart(2, '0')

const toJstDate = (ymd: string) => new Date(`${ymd}T00:00:00+09:00`)
const addDays = (ymd: string, days: number) => {
  const d = toJstDate(ymd)
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

const toJstHm = (iso: string) => {
  const d = new Date(iso)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

type ModalState =
  | { open: false }
  | {
      open: true
      dateYmd: string
      girlId: string
      girlName: string
      editedShifts: DisplayShift[]
    }

export default function ShiftGrid({
  weekStart,
  girls,
  businessFrom,
  businessTo,
  onReload,
}: Props) {
  const router = useRouter()
  const { save } = useSaveShifts()

  /* =========================
     今日基準7日間
  ========================= */
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => toJstDate(addDays(weekStart, i))),
    [weekStart]
  )

  /* =========================
     Grid Layout（固定）
  ========================= */
  const gridStyle = useMemo(
    () => ({
      display: 'grid' as const,
      gridTemplateColumns: `190px repeat(7, minmax(140px, 1fr))`,
    }),
    []
  )

  const [modal, setModal] = useState<ModalState>({ open: false })
  const [toast, setToast] = useState<string | null>(null)

  /* =========================
     保存処理
  ========================= */
  const handleSave = async () => {
    if (!modal.open) return

    const edited = modal.editedShifts

    const editedShifts: EditShift[] =
      edited.length === 0
        ? []
        : edited[0].type === 'holiday'
        ? [{ type: 'holiday', memo: edited[0].memo }]
        : [
            {
              type: 'time',
              start: edited[0].start,
              end: edited[0].end,
              memo: edited[0].memo,
            },
          ]

    const result = await save({
      girlId: modal.girlId,
      dateYmd: modal.dateYmd,
      editedShifts,
    })

    if (result.ok === false) {
      setToast(result.error)
      setTimeout(() => setToast(null), 2500)
      return
    }

    onReload?.()
    router.refresh()

    setToast('保存しました')
    setTimeout(() => setToast(null), 2000)
    setModal({ open: false })
  }

  return (
    <div className="overflow-x-auto">
      {/* ===== ヘッダー ===== */}
      <div style={gridStyle} className="border-b border-gray-400">
        <div />

        {days.map((d) => {
          const day = d.getDay()

          const colorClass =
            day === 0
              ? '!text-red-600'
              : day === 6
              ? '!text-blue-600'
              : '!text-gray-900'

          return (
            <div
              key={d.toISOString()}
              className={`py-2 text-center ${colorClass}`}
            >
              <div className="text-base font-semibold">
                {pad2(d.getDate())}
              </div>
              <div className="text-xs">（{WEEK[day]}）</div>
            </div>
          )
        })}
      </div>

      {/* ===== 本体 ===== */}
      {girls.map((girl) => (
        <div key={girl.id} style={gridStyle} className="border-b">
          {/* 🔥 キャスト中央寄せ */}
          <div className="px-2 py-2 text-center font-medium">
            {girl.name}
          </div>

          {days.map((d) => {
            const ymd = `${d.getFullYear()}-${pad2(
              d.getMonth() + 1
            )}-${pad2(d.getDate())}`

            const row = girl.shifts.find((s) => s.date === ymd)

            const display: DisplayShift[] = !row
              ? []
              : row.status === 'holiday'
              ? [{ type: 'holiday', memo: row.memo ?? undefined }]
              : row.start_at && row.end_at
              ? [
                  {
                    type: 'time',
                    start: toJstHm(row.start_at),
                    end: toJstHm(row.end_at),
                    memo: row.memo ?? undefined,
                  },
                ]
              : []

            return (
              <ShiftCell
                key={ymd}
                shifts={display}
                onClick={() =>
                  setModal({
                    open: true,
                    dateYmd: ymd,
                    girlId: girl.id,
                    girlName: girl.name,
                    editedShifts: display,
                  })
                }
              />
            )
          })}
        </div>
      ))}

      <ShiftEditModal
        open={modal.open}
        dateYmd={modal.open ? modal.dateYmd : ''}
        girlName={modal.open ? modal.girlName : ''}
        shifts={modal.open ? modal.editedShifts : []}
        businessFrom={businessFrom}
        businessTo={businessTo}
        onChange={(next) =>
          
          modal.open && setModal({ ...modal, editedShifts: next })
        }
        
        onClose={() => setModal({ open: false })}
        onSave={handleSave}
      />

      {toast && (
        <div className="fixed bottom-6 right-6 rounded bg-black px-4 py-2 text-sm text-white shadow">
          {toast}
        </div>
      )}
    </div>
  )
}