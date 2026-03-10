//app/shops/[shop_id]/reserve/confirm/page.tsx

'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSearchParams, useRouter, useParams } from 'next/navigation'
import { getSupabaseBrowser } from '@/lib/supabase/browser'
import { formatReservationTime } from '@/lib/formatters/formatReservationTime'
import { cn } from '@/lib/utils'
import dayjs from 'dayjs'

type Course = {
  id: string
  name: string | null
  duration_minutes: number
  base_price: number | null
}
type Girl = {
  id: string
  name: string
  shimei_fee?: number | null
  honshimei_fee?: number | null
}

type OptionRow = {
  id: string
  name: string
  price: number | null
  sort_order?: number | null
  is_active?: boolean | null
}

export default function ConfirmPage() {
  const router = useRouter()
  const search = useSearchParams()
  const params = useParams<{ shop_id: string }>()
  const supabase = getSupabaseBrowser()

  const shop_id = params.shop_id
  const course_id = search.get('course_id')
  const girl_id = search.get('girl_id')
  const start = search.get('start')
  const end = search.get('end')

  const isFree = !girl_id

  // --- 追加ステート ---
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [authUser, setAuthUser] = useState<string | null>(null)

  const [nominationFees, setNominationFees] = useState<Record<string, number>>({})
  const [course, setCourse] = useState<Course | null>(null)
  const [girl, setGirl] = useState<Girl | null>(null)
  const [options, setOptions] = useState<OptionRow[]>([])
  const [loading, setLoading] = useState(true)

  const [nominationType, setNominationType] = useState<'nomination' | 'main' | null>(null)
  const [selectedOptionIds, setSelectedOptionIds] = useState<Set<string>>(
    () => new Set()
  )

  const canSubmit = nominationType !== null

  if (!shop_id || !course_id || !start || !end) {
    return <div className="p-6 text-center text-gray-500">不正なURLです</div>
  }

  const jst = formatReservationTime(start, end)

  // --- Auth確認用 useEffect ---
  useEffect(() => {
    const checkAuth = async () => {
      const { data } = await supabase.auth.getUser()
      if (data?.user) {
        setAuthUser(data.user.id)
      }
    }
    checkAuth()
  }, [supabase])

  useEffect(() => {
    let aborted = false
    const load = async () => {
      setLoading(true)
      try {
        const courseRes = await supabase
          .from('courses')
          .select('id,name,duration_minutes,base_price')
          .eq('id', course_id)
          .maybeSingle()

        if (courseRes.error || !courseRes.data) {
          if (!aborted) {
            setCourse(null)
            setGirl(null)
            setOptions([])
          }
          return
        }

        const girlRes = girl_id
          ? await supabase
              .from('girls')
              .select('id,name,shop_id,shimei_fee,honshimei_fee')
              .eq('id', girl_id)
              .eq('shop_id', shop_id)
              .maybeSingle()
          : { data: null, error: null }

        const optionsRes = girl_id
          ? await supabase
              .from('girl_options')
              .select(`
                option_id,
                shop_options (
                  id,
                  name,
                  price,
                  sort_order,
                  is_active
                )
              `)
              .eq('shop_id', shop_id)
              .eq('girl_id', girl_id)
          : { data: [], error: null }

        if (!aborted) {
          setCourse(courseRes.data as Course)
          setGirl((girlRes as any)?.data ?? null)

          const normalizedOptions = Array.isArray(optionsRes.data)
            ? optionsRes.data
                .map((row: any) => row.shop_options)
                .filter((opt: any) => opt?.is_active)
                .sort((a: any, b: any) => a.sort_order - b.sort_order)
            : []

          const nominationRes = await supabase
            .from('shop_nomination_fees')
            .select('type, price, is_active')
            .eq('shop_id', shop_id)
            .eq('is_active', true)

          const nominationMap: Record<string, number> = {}
          nominationRes.data?.forEach((n) => {
  if (n.type === 'main' || n.type === '本指名' || n.type === 'main_nomination') {
    nominationMap['main'] = n.price
  } else if (n.type === 'nomination' || n.type === '指名' || n.type === 'net_nomination') {
    nominationMap['nomination'] = n.price
  } else {
    nominationMap[n.type] = n.price
  }
})

          setNominationFees(nominationMap)
          setOptions(normalizedOptions)
        }
      } catch (e) {
        if (!aborted) {
          setCourse(null)
          setGirl(null)
          setOptions([])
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

  const basePrice = course?.base_price ?? 0

  const actualMinutes = useMemo(() => {
    if (!start || !end) return 0
    return dayjs(end).diff(dayjs(start), 'minute')
  }, [start, end])

  const nominationFee = useMemo(() => {
    if (!nominationType) return 0
    return Number(nominationFees[nominationType] ?? 0)
  }, [nominationType, nominationFees])

  const optionsSum = useMemo(() => {
    if (!girl_id) return 0
    let sum = 0
    for (const id of selectedOptionIds) {
      const opt = options.find((o) => o.id === id)
      sum += Number(opt?.price ?? 0)
    }
    return sum
  }, [girl_id, selectedOptionIds, options])

  const totalPrice = useMemo(() => {
    if (!girl) return basePrice
    return basePrice + nominationFee + optionsSum
  }, [girl, basePrice, nominationFee, optionsSum])

  const toggleOption = (id: string) => {
    setSelectedOptionIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const onReserve = async () => {
    if (!nominationType) {
      alert('指名を選択してください')
      return
    }
    if (!course) return
    if (!isFree && !girl) return

    // 🔐 未ログイン時のバリデーション
    if (!name || !phone) {
      alert('名前と電話番号を入力してください')
      return
    }

    // --- API経由での予約処理 ---
    console.log("selectedOptionIds", selectedOptionIds)
    const response = await fetch(
      `/api/shops/${shop_id}/reserve`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          girl_id: girl_id ?? null,
          start,
          end,
          course_id,
          option_ids: Array.from(selectedOptionIds),
          name,
          phone,
          nomination_type: nominationType,
          total_price: totalPrice, // ← ★ 追加
        }),
      }
    )

    const result = await response.json()

    if (!response.ok) {
      alert(result.error || '予約に失敗しました')
      return
    }

    const reservationId = result.reservation_id

    // ✅ complete に渡すクエリを統合
    const qs = new URLSearchParams(search.toString())
    qs.set('total', String(totalPrice))

    if (isFree) {
      qs.delete('nomination')
      qs.delete('extras')
    } else {
      if (nominationType) qs.set('nomination', nominationType)
      else qs.delete('nomination')

      const extras = Array.from(selectedOptionIds)
      if (extras.length > 0) qs.set('extras', extras.join(','))
      else qs.delete('extras')
    }

    router.push(`/shops/${shop_id}/reserve/complete?${qs.toString()}`)
  }

  if (loading) return <div className="p-6 text-center">読み込み中...</div>
  if (!course) return <div className="p-6 text-center text-gray-500">データ取得に失敗しました</div>

  return (
    <div className="p-6 max-w-md mx-auto">
      <div className="flex justify-end mb-2 text-xs">
        {authUser ? (
          <span className="text-green-600 font-bold">
            ログイン中
            <button
              onClick={async () => {
                await supabase.auth.signOut()
                location.reload()
              }}
              className="ml-3 underline text-red-500"
            >
              ログアウト
            </button>
          </span>
        ) : (
          <span className="text-gray-400">未ログイン</span>
        )}
      </div>
      <h1 className="text-2xl font-bold text-green-700 text-center mb-6">予約内容の確認</h1>

      <div className="bg-white border rounded-xl shadow p-6 space-y-4">
        <div>
          <label className="text-xs text-gray-400">セラピスト</label>
          <p className="font-bold text-lg">
            {isFree ? 'フリー（担当おまかせ）' : girl?.name ?? '—'}
          </p>
        </div>

        {!authUser && (
          <div className="pt-4 border-t space-y-3">
            <label className="text-xs text-gray-400">お客様情報（必須）</label>
            <input
              type="text"
              placeholder="お名前"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border rounded-lg p-3"
            />
            <input
              type="tel"
              placeholder="電話番号（ハイフン不要）"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border rounded-lg p-3"
            />
          </div>
        )}

        <div>
          <label className="text-xs text-gray-400">コース</label>
          <p className="font-bold text-gray-700">
            {actualMinutes}分
          </p>
        </div>

        <div>
          <label className="text-xs text-gray-400">予約日時</label>
          <p className="font-bold text-gray-700">
            {jst.date}（{jst.weekday}）
            <span className="ml-2 text-xl text-green-600 font-black">{jst.time}</span>
          </p>
        </div>

        {!isFree && (
          <div className="pt-4 border-t space-y-2">
            <label className="text-xs text-gray-400">指名※必須</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNominationType('nomination')}
                className={cn(
                  'py-3 rounded-lg text-sm font-bold border transition-all active:scale-95',
                  nominationType === 'nomination'
                    ? 'border-green-300 bg-green-50 text-green-700'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                )}
              >
                ネット指名
                <span className="ml-2 text-xs font-semibold">
                  +¥{Number(nominationFees['nomination'] ?? 0).toLocaleString()}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setNominationType('main')}
                className={cn(
                  'py-3 rounded-lg text-sm font-bold border transition-all active:scale-95',
                  nominationType === 'main'
                    ? 'border-green-300 bg-green-50 text-green-700'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                )}
              >
                本指名
                <span className="ml-2 text-xs font-semibold">
                  +¥{Number(nominationFees['main'] ?? 0).toLocaleString()}
                </span>
              </button>
            </div>
          </div>
        )}

        {!isFree && (
          <div className="pt-4 border-t space-y-2">
            <label className="text-xs text-gray-400">オプション（任意）</label>
            {options.length === 0 ? (
              <div className="text-sm text-gray-400">選択可能なオプションがありません</div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {options.map((opt) => {
                  const selected = selectedOptionIds.has(opt.id)
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleOption(opt.id)}
                      className={cn(
                        'py-3 rounded-lg text-sm font-bold border transition-all active:scale-95 text-left px-3',
                        selected
                          ? 'border-cyan-300 bg-cyan-50 text-cyan-800'
                          : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate">{opt.name}</span>
                        <span className="text-xs font-semibold whitespace-nowrap">
                          +¥{Number(opt.price ?? 0).toLocaleString()}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        <div className="pt-4 border-t flex justify-between items-end">
          <span className="text-gray-500 font-medium">合計金額</span>
          <span className="text-3xl font-black text-green-700 tracking-tighter">
            ¥{Number(totalPrice).toLocaleString()}
          </span>
        </div>
      </div>
      <button
        onClick={onReserve}
        disabled={!canSubmit}
        className={`w-full mt-6 py-4 font-bold rounded-2xl shadow-lg active:scale-95 transition-all text-lg ${
          canSubmit
            ? 'bg-green-600 text-white'
            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
        }`}
      >
        予約を確定する
      </button>
    </div>
  )
}