'use client'

import { useEffect, useMemo, useState } from 'react'
import { useSearchParams, useRouter, useParams } from 'next/navigation'
import { getSupabaseBrowser } from '@/lib/supabase/browser'
import { formatReservationTime } from '@/lib/formatters/formatReservationTime'
import { cn } from '@/lib/utils'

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

type NominationType = 'shimei' | 'honshimei'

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

  if (!shop_id || !course_id || !start || !end) {
    return <div className="p-6 text-center text-gray-500">不正なURLです</div>
  }

  const jst = formatReservationTime(start, end)

  const [course, setCourse] = useState<Course | null>(null)
  const [girl, setGirl] = useState<Girl | null>(null)
  const [options, setOptions] = useState<OptionRow[]>([])
  const [loading, setLoading] = useState(true)

  const [nominationType, setNominationType] = useState<NominationType>('shimei')
  const [selectedOptionIds, setSelectedOptionIds] = useState<Set<string>>(
    () => new Set()
  )
  
console.log('authUser:', authUser)
console.log('girl_id:', girl_id)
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
              .select('id,name,shop_id')
              .eq('id', girl_id)
              .eq('shop_id', shop_id)  // ← 必須
              .maybeSingle()
          : { data: null, error: null }

        const optionsRes = girl_id
          ? await supabase
              .from('course_options')
              .select(`
                id,
                option_id,
                shop_options!course_options_option_id_fkey (
                  id,
                  name,
                  extra_price,
                  extra_duration_min,
                  sort_order,
                  is_active
                )
              `)
              .eq('course_id', course_id)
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
    return () => { aborted = true }
  }, [course_id, girl_id, shop_id, supabase])

  const basePrice = course?.base_price ?? 0

  const nominationFee = useMemo(() => {
    if (!girl_id) return 0
    const shimei = Number(girl?.shimei_fee ?? 0)
    const hon = Number(girl?.honshimei_fee ?? 0)
    return nominationType === 'honshimei' ? hon : shimei
  }, [girl_id, girl, nominationType])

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
    if (!girl_id) return basePrice
    return basePrice + nominationFee + optionsSum
  }, [girl_id, basePrice, nominationFee, optionsSum])

  const toggleOption = (id: string) => {
    setSelectedOptionIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  // --- 本番版 onReserve ---
  const normalizePhone = (phone: string) => phone.replace(/\D/g, '')

  const onReserve = async () => {
    if (!course) return
    if (!isFree && !girl) return

    let customerId: string

    // 🔐 ログイン済み
    if (authUser) {
      const { data: existing } = await supabase
        .from('customers')
        .select('id')
        .eq('shop_id', shop_id)
        .eq('auth_user_id', authUser)
        .maybeSingle()

      if (existing) {
        customerId = existing.id
      } else {
        const { data: created } = await supabase
          .from('customers')
          .insert({
            shop_id,
            auth_user_id: authUser,
            is_active: true,
          })
          .select()
          .single()

        if (!created) {
          alert('顧客登録失敗')
          return
        }
        customerId = created.id
      }
    } else {
      // 🔐 未ログイン
      if (!name || !phone) {
        alert('名前と電話番号を入力してください')
        return
      }

      const normalized = normalizePhone(phone)

      const { data: existing } = await supabase
        .from('customers')
        .select('id')
        .eq('shop_id', shop_id)
        .eq('phone', normalized)
        .maybeSingle()

      if (existing) {
        customerId = existing.id
      } else {
        const { data: created } = await supabase
          .from('customers')
          .insert({
            shop_id,
            name,
            phone: normalized,
            is_active: true,
          })
          .select()
          .single()

        if (!created) {
          alert('顧客登録失敗')
          return
        }
        customerId = created.id
      }
    }

    // ⛔ 1時間以内連続予約制限
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()

    const { data: recent } = await supabase
      .from('reservations')
      .select('id')
      .eq('shop_id', shop_id)
      .eq('customer_id', customerId)
      .gte('created_at', oneHourAgo)

    if (recent && recent.length > 0) {
      alert('短時間での連続予約はできません')
      return
    }

    const option_ids: Record<string, true> = {}
    if (!isFree) {
      for (const id of selectedOptionIds) option_ids[id] = true
    }

    const payload = {
      shop_id,
      girl_id: girl_id ?? null,
      course_id,
      course_name: course.name ?? null,
      customer_id: customerId,
      price: totalPrice,
      total_price: totalPrice,
      option_price: isFree ? 0 : nominationFee + optionsSum,
      start_time: start,
      end_time: end,
      status: 'pending',
      display_status: 'pending',
      channel: 'web',
      option_ids,
      created_at: new Date().toISOString(),
    }

    const { error } = await supabase.from('reservations').insert(payload)

    if (error) {
      alert(`保存失敗: ${error.message}`)
      return
    }

    // 🔥 顧客統計更新
    await supabase.rpc('increment_customer_reservation', {
  customer_id_input: customerId,
})

    router.push(
      `/shops/${shop_id}/reserve/complete?${search.toString()}&total=${totalPrice}`
    )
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

        {/* --- 追加UI: 顧客情報 --- */}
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
          <p className="font-bold text-gray-700">{course.name}</p>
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
            <label className="text-xs text-gray-400">指名</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNominationType('shimei')}
                className={cn(
                  'py-3 rounded-lg text-sm font-bold border transition-all active:scale-95',
                  nominationType === 'shimei'
                    ? 'border-green-300 bg-green-50 text-green-700'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                )}
              >
                指名
                <span className="ml-2 text-xs font-semibold">
                  +¥{Number(girl?.shimei_fee ?? 0).toLocaleString()}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setNominationType('honshimei')}
                className={cn(
                  'py-3 rounded-lg text-sm font-bold border transition-all active:scale-95',
                  nominationType === 'honshimei'
                    ? 'border-green-300 bg-green-50 text-green-700'
                    : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                )}
              >
                本指名
                <span className="ml-2 text-xs font-semibold">
                  +¥{Number(girl?.honshimei_fee ?? 0).toLocaleString()}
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
        className="w-full mt-6 py-4 bg-green-600 text-white font-bold rounded-2xl shadow-lg active:scale-95 transition-all text-lg"
      >
        予約を確定する
      </button>
    </div>
  )
}