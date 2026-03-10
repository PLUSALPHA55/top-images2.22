'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import ReservationStatusSection from './components/ReservationStatusSection'
// もし PutBody の型エラーが消えない場合は、一旦 any でキャストするか定義を更新してください
import type { PutBody } from '@/app/api/admin/reservations/[reservation_id]/route'

dayjs.extend(utc)
dayjs.extend(timezone)

const TIMEZONE = 'Asia/Tokyo'

type Girl = { id: string; name: string }
type Course = {
  id: string
  label?: string | null
  duration_minutes?: number | null
  base_price: number
}
type Option = {
  id: string
  name: string
  price: number
  duration_minutes?: number | null
}

type Props = {
  data: {
    reservation: {
      id: string
      shop_id: string
      customer_id: string | null
      start_time: string
      end_time: string
      girl_id: string | null
      course_id: string | null
      total_price: number | null
      status: 'pending' | 'confirmed' | 'canceled' | 'completed'
      channel: string | null
      course_name?: string | null
       course_minutes?: number | null   // ← これ追加
      price?: number | null
      shop_memo?: string | null
      nomination_type: string | null
      option_ids?: string[] | null
    }
    customer: {
      id?: string
      name?: string | null
      phone?: string | null
      member_no?: string | null
    } | null
    stats: any
    visitLogs: any[]
    details: Array<{ option_id: string; option_name?: string | null; price?: number | null }>
    selectedOptionIds?: string[]
  }
}

function toDatetimeLocalJST(iso: string): string {
  return dayjs.utc(iso).tz(TIMEZONE).format('YYYY-MM-DDTHH:mm')
}
function fromDatetimeLocalJSTToUtcIso(localValue: string): string {
  return dayjs.tz(localValue, TIMEZONE).utc().toISOString()
}
function channelLabel(channel: string | null): string {
  const map: Record<string, string> = {
    web: 'Web予約', phone: '電話', manual: '手動', line: 'LINE',
  }
  if (!channel) return '-'
  return map[channel] ?? channel
}
function safeNumber(n: unknown, fallback = 0): number {
  const v = Number(n)
  return Number.isFinite(v) ? v : fallback
}

export default function ReservationDetailClient({ data }: Props) {
  const router = useRouter()
  const { reservation, customer, stats, visitLogs = [], details = [] } = data

  const [startLocal, setStartLocal] = useState<string>(() => toDatetimeLocalJST(reservation.start_time))
  const [endLocal, setEndLocal] = useState<string>(() => toDatetimeLocalJST(reservation.end_time))
  const [girlId, setGirlId] = useState<string | null>(reservation.girl_id)
  const [courseId, setCourseId] = useState<string | null>(reservation.course_id)
  const normalizeNomination = (type?: string | null) => {
  if (!type) return 'free'
  if (type === 'main') return 'main_nomination'
  return type
}

const [selectionType, setSelectionType] =
useState<string>(normalizeNomination(reservation.nomination_type))
  
  // page.tsx から渡された値をストレートに使う
  const [custName, setCustName] = useState<string>(customer?.name || 'ゲスト')
  const [custPhone, setCustPhone] = useState<string>(customer?.phone || '')

  const [shopMemo, setShopMemo] = useState<string>(reservation.shop_memo ?? '')
  const [manualAdjustment, setManualAdjustment] = useState<number>(0)
  
  const initialOptionIds = useMemo(() => {
    if (data.selectedOptionIds) return data.selectedOptionIds.map(id => String(id))
    return details.map((d) => String(d.option_id)).filter(id => id && id !== 'undefined')
  }, [data.selectedOptionIds, details])

  const [optionIds, setOptionIds] = useState<string[]>(initialOptionIds)

  const [girls, setGirls] = useState<Girl[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [optionsByGirl, setOptionsByGirl] = useState<Record<string, Option[]>>({})

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/admin/reservations/create-data')
        const json = await res.json()
        setGirls(json.girls || [])
        setCourses((json.courses || []).map((c: any) => ({
        id: String(c.id),
        label: c.label ?? null,
         base_price: safeNumber(c.base_price ?? 0),
         duration_minutes: c.duration_minutes ?? null,
     })))
        setOptionsByGirl(json.optionsByGirl ?? {})
      } catch (e) { console.error(e) }
    }
    load()
  }, [])

  const availableOptions = useMemo<Option[]>(() => {
    const master: Option[] = girlId ? optionsByGirl[girlId] ?? [] : []
    const map = new Map<string, Option>()
    for (const o of master) map.set(String(o.id), o)
    for (const d of details) {
      if (!map.has(String(d.option_id))) {
        map.set(String(d.option_id), {
          id: String(d.option_id),
          name: d.option_name ?? '選択済み',
          price: d.price ?? 0
        })
      }
    }
    return Array.from(map.values())
  }, [girlId, optionsByGirl, details])
  
  const toggleOption = (id: string) => {
    const sId = String(id)
    setOptionIds(prev => prev.includes(sId) ? prev.filter(x => x !== sId) : [...prev, sId])
  }

  const nominationPrice = useMemo(() => {
    if (selectionType === 'nomination') return 1000
    if (selectionType === 'main_nomination') return 2000
    return 0
  }, [selectionType])

  const optionTotal = useMemo(() => {
    return availableOptions
      .filter(o => optionIds.includes(String(o.id)))
      .reduce((sum, o) => sum + o.price, 0)
  }, [availableOptions, optionIds])

  const selectedCourse = useMemo(() => courses.find(c => c.id === courseId), [courseId, courses])
  const basePrice =
selectedCourse?.base_price ??
safeNumber(reservation.total_price ?? 0)
  const previewTotal = basePrice + optionTotal + nominationPrice + manualAdjustment
  
  useEffect(() => {
    const dur =
selectedCourse?.duration_minutes ??
reservation.course_minutes ??
0
    if (dur && dur > 0 && startLocal) {
      setEndLocal(dayjs.tz(startLocal, TIMEZONE).add(dur, 'minute').format('YYYY-MM-DDTHH:mm'))
    }
  }, [startLocal, selectedCourse])
const courseLabel = useMemo(() => {
  if (selectedCourse) {
    return `${selectedCourse.label ?? ''} ${selectedCourse.duration_minutes ?? ''}分 ¥${selectedCourse.base_price.toLocaleString()}`
  }

  if (reservation.course_name && reservation.course_minutes) {
    return `${reservation.course_name}（${reservation.course_minutes}分）`
  }

  return '未選択'
}, [selectedCourse, reservation.course_name, reservation.course_minutes])
  const [isSaving, setIsSaving] = useState(false)
  
  const handleSaveAll = async () => {
    setIsSaving(true)
    try {
      
      // 型エラーを回避するためにペイロードを作成
      const payload: any = {
        start_time: fromDatetimeLocalJSTToUtcIso(startLocal),
        end_time: fromDatetimeLocalJSTToUtcIso(endLocal),
        girl_id: girlId,
        course_id: courseId,
        total_price: previewTotal,
        channel: reservation.channel || 'manual',
        nomination_type: selectionType,
        customer: { 
          name: custName, 
          phone: custPhone || null 
        },
        option_ids: optionIds,
        manual_adjustment: manualAdjustment,
        shop_memo: shopMemo, // ここでエラーが出ていた場合、payloadをanyにすることで解決
      }
      
      const res = await fetch(`/api/admin/reservations/${reservation.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error()
      router.refresh()
      router.back()
    } catch { alert('保存に失敗しました') } finally { setIsSaving(false) }
  }

  return (
    <div className="bg-[#f8fafc] min-h-screen pb-12 text-slate-800 font-sans">
      <div className="bg-white border-b sticky top-0 z-30 px-6 py-3 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-extrabold flex items-center gap-2">
            <span className="w-1.5 h-6 bg-slate-900 rounded-full" />
            予約詳細編集
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleSaveAll} disabled={isSaving} className="bg-slate-900 hover:bg-black text-white px-6 py-2 rounded-lg text-sm font-bold shadow-lg disabled:opacity-50 transition-all active:scale-95">
            {isSaving ? '保存中...' : '変更を保存'}
          </button>
          <button onClick={() => router.back()} className="text-slate-400 hover:text-slate-600">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      </div>

      <div className="max-w-[1240px] mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border p-6">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">顧客プロフィール</h2>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] text-slate-400 font-bold">会員ID</p>
                <p className="text-sm font-extrabold">{customer?.member_no ?? '-'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[10px] text-slate-400 font-bold">予約経由</p>
                <p className="font-bold">{channelLabel(reservation.channel)}</p>
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400">氏名</label>
                <input value={custName} onChange={(e) => setCustName(e.target.value)} className="w-full bg-slate-50 border-none rounded-xl px-4 py-2 text-sm font-bold mt-1" />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400">電話番号（編集不可）</label>
                <input 
                  value={custPhone} 
                  readOnly // ← 編集禁止にする
                  className="w-full bg-slate-100 border-none rounded-xl px-4 py-2 text-sm font-bold mt-1 font-mono text-slate-500 cursor-not-allowed"
                  
                />
              </div>
              <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-50">
                <div className="text-center">
                  <p className="text-[10px] text-slate-400 font-bold">来店</p>
                  <p className="text-md font-extrabold">{stats?.visit_count ?? 0}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-slate-400 font-bold text-rose-500">ｷｬﾝｾﾙ</p>
                  <p className="text-md font-extrabold text-rose-500">{stats?.cancel_count ?? 0}</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-slate-400 font-bold text-rose-700">無断</p>
                  <p className="text-md font-extrabold text-rose-700">{stats?.no_show_count ?? 0}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border p-6">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">来店履歴</h2>
            <div className="max-h-[200px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              {visitLogs.length > 0 ? (
                visitLogs.map((log: any) => (
                  <div key={log.id} className="bg-slate-50 rounded-lg p-3 text-xs border border-slate-100">
                    <div className="flex justify-between font-bold text-slate-500 mb-1">
                      <span>{dayjs(log.start_time).format('YYYY/MM/DD')}</span>
                      <span>{dayjs(log.start_time).format('HH:mm')}～</span>
                    </div>
                    <div className="font-bold">
                      {log.course_name} / {log.girl?.name ?? 'フリー'}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 text-center py-4">履歴はありません</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border p-6">
            <h2 className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded uppercase tracking-widest mb-4 w-fit">店舗共有メモ</h2>
            <textarea
              value={shopMemo}
              onChange={(e) => setShopMemo(e.target.value)}
              placeholder="特記事項を入力..."
              className="w-full h-32 bg-amber-50/30 border-none rounded-xl p-4 text-sm font-medium text-slate-600 focus:ring-1 focus:ring-amber-200"
            />
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border p-8">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-8">予約詳細</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-400 uppercase">開始時刻</label>
                <input type="datetime-local" value={startLocal} onChange={(e) => setStartLocal(e.target.value)} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 font-bold" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-400 uppercase">終了時刻（自動）</label>
                <input type="datetime-local" value={endLocal} disabled className="w-full bg-slate-100 border-none rounded-xl px-4 py-3 font-bold text-slate-500" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-400 uppercase">キャスト</label>
                <select value={girlId ?? ''} onChange={(e) => setGirlId(e.target.value || null)} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 font-bold">
                  <option value="">フリー</option>
                  {girls.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-400 uppercase">コース</label>
                <select value={courseId ?? ''} onChange={(e) => setCourseId(e.target.value || null)} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 font-bold">
                  <option value="" disabled>
                 現在：{courseLabel}
                 </option>

{courses.map(c => (
<option key={c.id} value={c.id}>
{c.label ?? ''} {c.duration_minutes}分 ¥{c.base_price.toLocaleString()}
</option>
))}
                </select>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[11px] font-extrabold text-slate-400 uppercase mb-2 block">指名タイプ</label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { key: 'free', label: 'フリー ¥0' },
                    { key: 'nomination', label: '指名 ¥1,000' },
                    { key: 'main_nomination', label: '本指名 ¥2,000' }
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setSelectionType(t.key)}
                      className={`rounded-xl px-3 py-4 text-sm font-bold border transition-all ${selectionType === t.key ? 'bg-slate-900 text-white border-slate-900 shadow-md' : 'bg-slate-50 border-slate-100 text-slate-500'}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1 md:col-span-2 mt-4">
                <label className="text-[11px] font-extrabold text-slate-400 uppercase mb-3 block">オプション選択</label>
                <div className="grid grid-cols-3 gap-3">
                  {availableOptions.map((opt) => {
                    const isSelected = optionIds.includes(String(opt.id))
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleOption(opt.id)}
                        className={`rounded-xl px-3 py-4 text-sm font-bold border transition-all truncate text-center ${
                          isSelected 
                            ? 'bg-slate-900 text-white border-slate-900 shadow-md' 
                            : 'bg-slate-50 border-slate-100 text-slate-500'
                        }`}
                      >
                        {opt.name} ¥{opt.price.toLocaleString()}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-400 uppercase">手動調整（±）</label>
                <input type="number" value={manualAdjustment} onChange={(e) => setManualAdjustment(Number(e.target.value))} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 font-bold" />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-400 uppercase">合計（プレビュー）</label>
                <div className="w-full bg-slate-900 text-white rounded-xl px-4 py-3 font-extrabold text-xl shadow-inner text-center">
                  ¥{previewTotal.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          <ReservationStatusSection 
            reservationId={data.reservation.id} 
            currentStatus={data.reservation.status} 
          />
        </div>
      </div>
    </div>
  )
}