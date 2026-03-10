'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import dayjs from 'dayjs'

import { getSupabaseBrowser } from '@/lib/supabase/browser'
import { formatReservationTime } from '@/lib/formatters/formatReservationTime'

type Course = {
  id: string
  label: string | null
  duration_minutes: number
  base_price: number | null
}

type Girl = {
  id: string
  name: string
}

type OptionRow = {
  id: string
  name: string
  price: number | null
  sort_order?: number | null
  is_active?: boolean | null
}

export default function ReserveCompletePage() {
  const router = useRouter()
  const search = useSearchParams()
  const params = useParams<{ shop_id: string }>()

  const supabase = getSupabaseBrowser()

  const shop_id = params.shop_id

  // confirm から来る想定（ID中心）
  const course_id = search.get('course_id')
  const girl_id = search.get('girl_id') // free の場合 null
  const start = search.get('start')
  const end = search.get('end')

  // confirm が最後に付けている total（表示の最終保険）
  const totalFromQuery = Number(search.get('total') ?? 0)

  // 将来 confirm 側が渡すようになった場合にも壊れない拡張受け口（今無くてもOK）
  const nominationType = search.get('nomination') as
  | 'nomination'
  | 'main'
  | null

// confirm は extras で渡している
const optionIdsRaw = search.get('extras') ?? ''

const optionIds = optionIdsRaw
  ? optionIdsRaw.split(',').map((s) => s.trim()).filter(Boolean)
  : []

  const isFree = !girl_id

  // 共通フォーマッター
  const jst = formatReservationTime(start, end)

  const actualMinutes = useMemo(() => {
    if (!start || !end) return 0
    return dayjs(end).diff(dayjs(start), 'minute')
  }, [start, end])

  const [course, setCourse] = useState<Course | null>(null)
  const [girl, setGirl] = useState<Girl | null>(null)
  const [options, setOptions] = useState<OptionRow[]>([])
  const [nominationFees, setNominationFees] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)

  // URL最低要件
  if (!shop_id || !course_id || !start || !end) {
    return <div className="p-6 text-center text-gray-500">不正なURLです</div>
  }

  useEffect(() => {
    let aborted = false

    const load = async () => {
      setLoading(true)
      try {
        // 1) course
        const courseRes = await supabase
          .from('courses')
          .select('id,label,duration_minutes,base_price')
          .eq('id', course_id)
          .maybeSingle()

        if (courseRes.error || !courseRes.data) {
          if (!aborted) {
            setCourse(null)
            setGirl(null)
            setOptions([])
            setNominationFees({})
          }
          return
        }

        // 2) girl（free の場合は取得しない）
        let girlData: Girl | null = null
        if (girl_id) {
          const girlRes = await supabase
            .from('girls')
            .select('id,name,shop_id')
            .eq('id', girl_id)
            .eq('shop_id', shop_id)
            .maybeSingle()

          if (girlRes.data && !girlRes.error) {
            girlData = { id: girlRes.data.id, name: girlRes.data.name }
          }
        }

        // 3) options（free の場合は空でOK）
        let normalizedOptions: OptionRow[] = []
        if (girl_id) {
          const optionsRes = await supabase
            .from('girl_options')
            .select(
              `
              option_id,
              shop_options (
                id,
                name,
                price,
                sort_order,
                is_active
              )
            `
            )
            .eq('shop_id', shop_id)
            .eq('girl_id', girl_id)

          if (!optionsRes.error && Array.isArray(optionsRes.data)) {
            normalizedOptions = optionsRes.data
              .map((row: any) => row.shop_options)
              .filter((opt: any) => opt?.is_active)
              .sort((a: any, b: any) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
              .map((opt: any) => ({
                id: String(opt.id),
                name: String(opt.name),
                price: opt.price ?? 0,
                sort_order: opt.sort_order ?? null,
                is_active: opt.is_active ?? null,
              }))
          }
        }
// 3.5) reservation options（予約に紐づくオプション）
let reservationOptions: OptionRow[] = []

if (optionIds.length > 0) {
  const reservationOptionsRes = await supabase
    .from('shop_options')
    .select('id,name,price')
    .in('id', optionIds)

  if (!reservationOptionsRes.error && reservationOptionsRes.data) {
    reservationOptions = reservationOptionsRes.data
  }
}
        // 4) nomination fees（free の場合も取得してOKだが、表示は girl ありの時だけ）
        const nominationRes = await supabase
          .from('shop_nomination_fees')
          .select('type, price, is_active')
          .eq('shop_id', shop_id)
          .eq('is_active', true)

        const map: Record<string, number> = {}
        if (!nominationRes.error && Array.isArray(nominationRes.data)) {
          for (const n of nominationRes.data) {
            map[String(n.type)] = Number(n.price ?? 0)
          }
        }

        if (!aborted) {
          setCourse(courseRes.data as Course)
          setGirl(girlData)
          setOptions(reservationOptions.length > 0 ? reservationOptions : normalizedOptions)
          setNominationFees(map)
        }
      } finally {
        if (!aborted) setLoading(false)
      }
    }

    load()
    return () => {
      aborted = true
    }
  }, [course_id, girl_id, shop_id, supabase])

  const basePrice = useMemo(() => Number(course?.base_price ?? 0), [course])

  const nominationFee = useMemo(() => {
    if (!nominationType) return 0
    return Number(nominationFees[nominationType] ?? 0)
  }, [nominationType, nominationFees])

  const optionsSum = useMemo(() => {
    if (isFree) return 0
    if (optionIds.length === 0) return 0

    let sum = 0
    for (const id of optionIds) {
      const opt = options.find((o) => o.id === id)
      sum += Number(opt?.price ?? 0)
    }
    return sum
  }, [isFree, optionIds, options])

  // ✅ 最終表示金額：基本は「計算できるなら計算」、できない場合は confirm が渡した total を採用
  const totalPrice = useMemo(() => {
    // free は base だけ
    if (isFree) {
      return basePrice > 0 ? basePrice : totalFromQuery
    }

    // girl 指名ありの場合：nomination/option がURLに来てないなら計算不能→totalFromQuery
    const canRecalc = Boolean(nominationType) || optionIds.length > 0

    if (canRecalc) {
      const v = basePrice + nominationFee + optionsSum
      return v > 0 ? v : totalFromQuery
    }

    // confirm から total が来ている想定
    return totalFromQuery
  }, [isFree, basePrice, nominationType, optionIds.length, nominationFee, optionsSum, totalFromQuery])

// ==========================
// 🔥 Hooks は必ず上に置く
// ==========================

const selectedOptionLabels = useMemo(() => {
  if (isFree) return []
  if (!optionIds || optionIds.length === 0) return []

  const labels: string[] = []

  for (const id of optionIds) {
    const opt = options.find((o) => o.id === id)
    if (opt?.name) {
      labels.push(`${opt.name} ¥${Number(opt.price ?? 0).toLocaleString()}`)
    }
  }

  return labels
}, [isFree, optionIds, options])

const therapistLabel = isFree
  ? 'フリー（担当おまかせ）'
  : (girl?.name ?? '—')

const nominationLabel =
  nominationType === 'nomination'
    ? 'ネット指名'
    : nominationType === 'main'
      ? '本指名'
      : '—'


// ==========================
// 🔥 ここからUI条件分岐
// ==========================

if (loading) {
  return <div className="p-6 text-center">読み込み中...</div>
}

if (!course) {
  return (
    <div className="p-6 text-center text-gray-500">
      データ取得に失敗しました
    </div>
  )
}

  return (
    <div className="p-6 max-w-md mx-auto text-center pb-20">
      <div className="mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h1 className="text-2xl text-gray-800 font-bold">予約の送信が完了しました</h1>
        <p className="text-sm text-gray-500 mt-2">
          店舗からの折り返し連絡をもって<br />
          正式に予約確定となります。
        </p>
      </div>

      <div className="bg-white border border-gray-100 rounded-3xl shadow-sm p-6 mb-8 text-left">
        <h2 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4 border-b pb-2">
          Reservation Details
        </h2>

        <div className="mb-6">
          <div className="text-gray-400 text-xs mb-1">予約日時</div>
          {jst.date ? (
            <div className="text-lg font-bold text-gray-800">
              {jst.date}（{jst.weekday}）
              <div className="text-2xl text-green-600">{jst.time}</div>
            </div>
          ) : (
            <div className="text-gray-400">不明</div>
          )}
        </div>

        <div className="mb-4">
          <div className="text-gray-400 text-xs mb-1">セラピスト</div>
          <div className="text-lg font-bold text-gray-800">{therapistLabel}</div>
        </div>

<div className="mb-4">
  <div className="text-gray-400 text-xs mb-1">コース</div>

  <div className="text-lg font-bold text-gray-800">
    {course.label} {course.duration_minutes}分 ¥{Number(course.base_price ?? 0).toLocaleString()}
  </div>
</div>

        {/* 指名 / オプション（free は非表示） */}
        {!isFree && (
          <div className="grid grid-cols-2 gap-4 mt-6 pt-6 border-t border-gray-50">
<div>
  <div className="text-gray-400 text-xs mb-1">指名</div>

  <div className={nominationType ? 'font-bold text-gray-800 text-sm' : 'text-gray-400 text-sm'}>
    {nominationType
      ? `${nominationLabel} ¥${Number(nominationFees[nominationType] ?? 0).toLocaleString()}`
      : '—'}
  </div>
</div>

            <div>
              <div className="text-gray-400 text-xs mb-1">オプション</div>
              {selectedOptionLabels.length > 0 ? (
                <div className="flex flex-col gap-1">
                  {selectedOptionLabels.map((label) => (
                    <div key={label} className="font-bold text-gray-800 text-sm">
                      {label}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-gray-400 text-sm">—</div>
              )}
            </div>
          </div>
        )}

        <div className="mt-8 py-4 bg-gray-50 rounded-2xl text-center border border-gray-100">
          <div className="text-gray-400 text-xs mb-1 font-medium">お支払い合計</div>
          <div className="text-3xl font-black text-gray-800">
            <span className="text-lg mr-1 italic">¥</span>
            {Number(totalPrice).toLocaleString()}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <button
          onClick={() => router.push(`/shops/${shop_id}`)}
          className="w-full py-4 bg-gray-900 text-white font-bold rounded-2xl shadow-lg hover:bg-black transition-all"
        >
          ホームへ戻る
        </button>
      </div>
    </div>
  )
}