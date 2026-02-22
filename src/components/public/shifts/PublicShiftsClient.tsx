'use client'

import { useMemo } from 'react'
import { usePublicWeeklyShifts } from '@/hooks/public/shifts/usePublicWeeklyShifts'

/* =========================
   API固定型（凍結）
   ========================= */
type Shift = {
  date: string
  start_time: string
  end_time: string
}

type Girl = {
  girl_id: string
  girl_name: string
  sort_order: number
  shifts: Shift[]
}

type Props = {
  shopId: string
  weekStart: string
}

/* =========================
   JST utils（凍結）
   ========================= */
const WEEK = ['日', '月', '火', '水', '木', '金', '土'] as const
const pad2 = (n: number) => String(n).padStart(2, '0')

const toJstDate = (ymd: string) =>
  new Date(`${ymd}T00:00:00+09:00`)

/* 今日（JST） */
const todayYmd = () => {
  const d = new Date()
  const jst = new Date(d.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' }))
  return `${jst.getFullYear()}-${pad2(jst.getMonth() + 1)}-${pad2(jst.getDate())}`
}

const addDays = (ymd: string, days: number) => {
  const d = toJstDate(ymd)
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/* HH:mm / ISO 両対応 */
const toHm = (v: string) => {
  if (/^\d{2}:\d{2}$/.test(v)) return v
  const d = new Date(v)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/* =========================
   Component（最終凍結）
   ========================= */
export default function PublicShiftsClient({ shopId, weekStart }: Props) {
  /* ===== 過去防止：今日より前は自動補正 ===== */
  const today = todayYmd()
  const safeWeekStart = weekStart < today ? today : weekStart

  const result = usePublicWeeklyShifts(shopId, safeWeekStart)

  /* ===== 表示用7日間（今日 or 指定日 起点） ===== */
  const days = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const ymd = addDays(safeWeekStart, i)
      const d = toJstDate(ymd)
      return {
        ymd,
        label: `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
        dow: WEEK[d.getDay()],
        isSun: d.getDay() === 0,
        isSat: d.getDay() === 6,
      }
    })
  }, [safeWeekStart])

  /* ===== ナビ（URLクエリのみ） ===== */
  const moveTo = (ymd: string) => {
    const params = new URLSearchParams(window.location.search)
    params.set('week_start', ymd)
    params.set('shop_id', shopId)
    window.location.search = params.toString()
  }

  const goToday = () => moveTo(today)
  const goNext = () => moveTo(addDays(safeWeekStart, 7))

  /* ===== 状態分岐（凍結） ===== */
  switch (result.status) {
    case 'loading':
      return <div style={{ padding: 16 }}>読み込み中...</div>

    case 'error':
      return (
        <div style={{ padding: 16, color: 'red' }}>
          取得失敗
        </div>
      )

    case 'ok': {
      const girls = result.girls

      return (
        <div style={{ padding: 16, overflowX: 'auto' }}>
          {/* ===== ナビ ===== */}
          <div
            style={{
              display: 'flex',
              gap: 12,
              alignItems: 'center',
              marginBottom: 12,
              position: 'sticky',
              top: 0,
              zIndex: 10,
              background: '#fff',
              padding: '8px 0',
            }}
          >
            <button
              onClick={goToday}
              style={{
                padding: '6px 10px',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              今日に戻る
            </button>

            <button
              onClick={goNext}
              style={{
                padding: '6px 10px',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              次の7日間 ＞
            </button>
          </div>

          {/* ===== ヘッダー ===== */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '160px repeat(7, minmax(90px, 1fr))',
              fontWeight: 600,
              borderBottom: '1px solid #ddd',
              paddingBottom: 6,
            }}
          >
            <div />
            {days.map((d) => (
              <div
                key={d.ymd}
                style={{
                  textAlign: 'center',
                  color: d.isSun ? '#e53935' : d.isSat ? '#1e88e5' : '#333',
                  fontSize: 13,
                }}
              >
                {d.label}（{d.dow}）
              </div>
            ))}
          </div>

          {/* ===== 本体 ===== */}
          {girls.map((girl) => (
            <div
              key={girl.girl_id}
              style={{
                display: 'grid',
                gridTemplateColumns: '160px repeat(7, minmax(90px, 1fr))',
                borderBottom: '1px solid #eee',
                padding: '8px 0',
              }}
            >
              <div style={{ fontWeight: 500 }}>{girl.girl_name}</div>

              {days.map((d) => {
                const shift = girl.shifts.find(
                  (s) => s.date === d.ymd
                )

                return (
                  <div
                    key={d.ymd}
                    style={{
                      textAlign: 'center',
                      fontSize: 13,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {shift
                      ? `${toHm(shift.start_time)}～${toHm(shift.end_time)}`
                      : '—'}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )
    }
  }
}
