// app/shifts/page.tsx
import { notFound } from 'next/navigation'
import Link from 'next/link'
import PublicShiftsClient from '@/components/public/shifts/PublicShiftsClient'
import { resolvePublicShopId } from '@/lib/public/resolvePublicShopId'

export const dynamic = 'force-dynamic'

type Props = {
  searchParams?: {
    week_start?: string
    shop_id?: string
  }
}

/* =========================
   JST util（page専用）
   ========================= */
const jstTodayYmd = () => {
  const now = new Date()
  const jst = new Date(
    now.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })
  )
  const y = jst.getFullYear()
  const m = String(jst.getMonth() + 1).padStart(2, '0')
  const d = String(jst.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const addDaysYmd = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T00:00:00+09:00`)
  d.setDate(d.getDate() + days)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

export default async function ShiftsPage({ searchParams }: Props) {
  const rawWeekStart =
    typeof searchParams?.week_start === 'string'
      ? searchParams.week_start
      : undefined

  const rawShopId =
    typeof searchParams?.shop_id === 'string'
      ? searchParams.shop_id
      : undefined

  if (!rawShopId) {
    return (
      <div style={{ padding: 24, color: 'red' }}>
        shop_id が不足しています
      </div>
    )
  }

  const resolved = await resolvePublicShopId(rawShopId)
  if (!resolved.ok) notFound()

  /* ===== 今日起点の7日間に補正 ===== */
  const today = jstTodayYmd()
  const weekStart =
    rawWeekStart && rawWeekStart >= today ? rawWeekStart : today

  const nextWeekStart = addDaysYmd(weekStart, 7)

  return (
    <div>
      {/* 次の7日間ナビ（前週なし） */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', padding: 12 }}>
        <Link
          href={`/shifts?shop_id=${resolved.shopId}&week_start=${nextWeekStart}`}
          style={{ fontSize: 14, color: '#2563eb' }}
        >
          次の7日間 ＞
        </Link>
      </div>

      <PublicShiftsClient
        shopId={resolved.shopId}
        weekStart={weekStart}
      />
    </div>
  )
}
