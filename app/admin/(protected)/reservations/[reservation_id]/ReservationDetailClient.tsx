'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import timezone from 'dayjs/plugin/timezone'
import ReservationStatusSection from './components/ReservationStatusSection'

dayjs.extend(utc)
dayjs.extend(timezone)

const TIMEZONE = 'Asia/Tokyo'

type Girl = { id: string; name: string }
type Course = { id: string; name: string; base_price: number; duration_minutes?: number | null }
type Option = { id: string; name: string; price: number; duration_minutes?: number | null }

type SuggestCustomer = { id: string; name: string | null; phone: string }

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
      status: string
      channel: string | null

      // スナップショット（あれば表示）
      course_name?: string | null
      price?: number | null

      shop_memo?: string | null
    }
    customer: {
      id?: string
      name?: string | null
      phone?: string | null
      member_no?: string | null
    } | null
    stats: any
    visitLogs: any[]
    ngGirls: any[]
    details: Array<{ option_id: string; option_name?: string | null; price?: number | null }>
    discounts: any[]
  }
}

/* =========================
  helpers
========================= */
function toDatetimeLocalJST(iso: string): string {
  // datetime-local は timezone を持てないので JST 表示値に整形
  const d = dayjs(iso).tz(TIMEZONE)
  return d.format('YYYY-MM-DDTHH:mm')
}

function fromDatetimeLocalJSTToUtcIso(localValue: string): string {
  // localValue は "YYYY-MM-DDTHH:mm"
  // それを JST として解釈 → UTC ISO へ
  const d = dayjs.tz(localValue, TIMEZONE)
  return d.utc().toISOString()
}

function channelLabel(channel: string | null): string {
  const map: Record<string, string> = {
    web: 'Web予約',
    phone: '電話',
    manual: '手動',
    line: 'LINE',
  }
  if (!channel) return '-'
  return map[channel] ?? channel
}

function normalizePhoneLoose(input: string): string {
  // UI側は候補検索用に軽く整形（DB保存はAPI側 normalizePhone を正とする）
  return (input || '').replace(/[^\d+]/g, '').trim()
}

export default function ReservationDetailClient({ data }: Props) {
  const router = useRouter()

  const { reservation, customer, stats, visitLogs = [], ngGirls = [], details = [] } = data

  // メモ
  const [shopMemo, setShopMemo] = useState(reservation?.shop_memo ?? '')
  const [isSavingMemo, setIsSavingMemo] = useState(false)

  // ====== 完全フォーム state ======
  const [startLocal, setStartLocal] = useState<string>(() => toDatetimeLocalJST(reservation.start_time))
  const [endLocal, setEndLocal] = useState<string>(() => toDatetimeLocalJST(reservation.end_time))

  const [girlId, setGirlId] = useState<string | null>(reservation.girl_id)
  const [courseId, setCourseId] = useState<string | null>(reservation.course_id)

  // 顧客（編集可能）
  const [custName, setCustName] = useState<string>(customer?.name ?? 'ゲスト')
  const [custPhone, setCustPhone] = useState<string>(customer?.phone ?? '')
  const [channel, setChannel] = useState<string>(reservation.channel ?? 'manual')

  // オプション
  const initialOptionIds = useMemo(() => details.map((d) => d.option_id).filter(Boolean), [details])
  const [optionIds, setOptionIds] = useState<string[]>(initialOptionIds)

  // 手動調整
  const [manualAdjustment, setManualAdjustment] = useState<number>(0)

  // 保存状態
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveOkMsg, setSaveOkMsg] = useState<string | null>(null)

  // ====== マスターデータ ======
  const [girls, setGirls] = useState<Girl[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [optionsByGirl, setOptionsByGirl] = useState<Record<string, Option[]>>({})
  const [isLoadingMasters, setIsLoadingMasters] = useState(false)

  // 電話サジェスト
  const [suggestions, setSuggestions] = useState<SuggestCustomer[]>([])
  const [isSuggesting, setIsSuggesting] = useState(false)
  const suggestAbortRef = useRef<AbortController | null>(null)
  const suggestTimerRef = useRef<number | null>(null)

  // ====== JST表示用 ======
  const startJst = useMemo(() => dayjs(reservation.start_time).tz(TIMEZONE), [reservation.start_time])
  const endJst = useMemo(() => dayjs(reservation.end_time).tz(TIMEZONE), [reservation.end_time])
  const isNextDay = !startJst.isSame(endJst, 'day')

  // キャンセル警告判定
  const isHighCancel = (stats?.cancel_count ?? 0) >= 3 || (stats?.no_show_count ?? 0) >= 2

  // ステータス変換
  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      pending: '承認待ち',
      confirmed: '予約確定',
      completed: '来店済',
      canceled: 'キャンセル',
      no_show: '無断欠席',
    }
    return labels[status] || status
  }

  const getStatusStyle = (status: string) => {
    const styles: Record<string, string> = {
      completed: 'bg-green-100 text-green-700',
      canceled: 'bg-red-100 text-red-600',
      no_show: 'bg-red-200 text-red-800',
      confirmed: 'bg-blue-100 text-blue-700',
      pending: 'bg-gray-100 text-gray-600',
    }
    return styles[status] || 'bg-gray-100 text-gray-600'
  }

  // ====== masters fetch ======
  useEffect(() => {
    let mounted = true
    const load = async () => {
      setIsLoadingMasters(true)
      try {
        const res = await fetch('/api/admin/reservations/create-data', { method: 'GET' })
        if (!res.ok) throw new Error('failed_to_load_masters')
        const json = (await res.json()) as {
          girls: Girl[]
          courses: any[]
          optionsByGirl: Record<string, Option[]>
        }

        if (!mounted) return
        setGirls(json.girls ?? [])

        // courses は API側の型揺れを吸収（base_price が無い可能性を潰す）
        const safeCourses: Course[] = (json.courses ?? [])
          .map((c: any) => ({
            id: String(c.id),
            name: String(c.name ?? ''),
            base_price: Number(c.base_price ?? c.price ?? 0),
            duration_minutes: c.duration_minutes ?? null,
          }))
          .filter((c) => c.id && c.name)

        setCourses(safeCourses)
        setOptionsByGirl(json.optionsByGirl ?? {})
      } catch {
        // masters が取れなくても、画面自体は落とさない
        if (!mounted) return
        setGirls([])
        setCourses([])
        setOptionsByGirl({})
      } finally {
        if (!mounted) return
        setIsLoadingMasters(false)
      }
    }
    load()
    return () => {
      mounted = false
    }
  }, [])

  // ====== option list based on girl ======
  const availableOptions: Option[] = useMemo(() => {
    if (!girlId) return []
    return optionsByGirl[girlId] ?? []
  }, [girlId, optionsByGirl])

  // girl 変更時：その子で選べない option を自動で外す（事故防止）
  useEffect(() => {
    if (!girlId) {
      setOptionIds([])
      return
    }
    const allowed = new Set((optionsByGirl[girlId] ?? []).map((o) => o.id))
    setOptionIds((prev) => prev.filter((id) => allowed.has(id)))
  }, [girlId, optionsByGirl])

  // ====== pricing preview ======
  const selectedCourse = useMemo(() => {
    if (!courseId) return null
    return courses.find((c) => c.id === courseId) ?? null
  }, [courseId, courses])

  const optionTotal = useMemo(() => {
    if (!availableOptions.length || !optionIds.length) return 0
    const map = new Map(availableOptions.map((o) => [o.id, o.price]))
    return optionIds.reduce((sum, id) => sum + (map.get(id) ?? 0), 0)
  }, [availableOptions, optionIds])

  const basePrice = selectedCourse?.base_price ?? (reservation.price ?? 0) ?? 0
  const previewTotal = basePrice + optionTotal + (manualAdjustment ?? 0)

  // ====== phone suggest ======
  useEffect(() => {
    const q = normalizePhoneLoose(custPhone)

    // 3文字未満はサジェストしない（1000店舗想定の負荷最適化）
    if (!q || q.length < 3) {
      setSuggestions([])
      return
    }

    if (suggestTimerRef.current) window.clearTimeout(suggestTimerRef.current)

    suggestTimerRef.current = window.setTimeout(async () => {
      setIsSuggesting(true)
      setSaveError(null)

      try {
        // 既存があれば中断
        if (suggestAbortRef.current) suggestAbortRef.current.abort()
        const ac = new AbortController()
        suggestAbortRef.current = ac

        // shop_id は reservation.shop_id を使う（1000店舗でも正しい）
        const url = `/api/admin/customers/suggest?shop_id=${encodeURIComponent(
          reservation.shop_id
        )}&q=${encodeURIComponent(q)}`

        const res = await fetch(url, { signal: ac.signal })
        if (!res.ok) {
          // suggest API がまだ無い / 500 でも UI は落とさない
          setSuggestions([])
          return
        }

        const json = (await res.json()) as { customers?: SuggestCustomer[] }
        setSuggestions(Array.isArray(json.customers) ? json.customers : [])
      } catch {
        setSuggestions([])
      } finally {
        setIsSuggesting(false)
      }
    }, 250)

    return () => {
      if (suggestTimerRef.current) window.clearTimeout(suggestTimerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [custPhone, reservation.shop_id])

  const applySuggestion = (c: SuggestCustomer) => {
    setCustPhone(c.phone)
    setCustName(c.name ?? 'ゲスト')
    setSuggestions([])
  }

  // ====== save memo ======
  const handleSaveMemo = async () => {
    setIsSavingMemo(true)
    try {
      const res = await fetch(`/api/admin/reservations/${reservation.id}/memo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop_memo: shopMemo }),
      })
      if (!res.ok) throw new Error('failed')
      alert('メモを保存しました')
    } catch {
      alert('保存に失敗しました')
    } finally {
      setIsSavingMemo(false)
    }
  }

  // ====== main save ======
  const handleSaveAll = async () => {
    setIsSaving(true)
    setSaveError(null)
    setSaveOkMsg(null)

    try {
      // 入力 → UTC ISO に変換して送る（APIのtimestamp with time zone運用と整合）
      const startUtc = fromDatetimeLocalJSTToUtcIso(startLocal)
      const endUtc = fromDatetimeLocalJSTToUtcIso(endLocal)

      const payload = {
        start_time: startUtc,
        end_time: endUtc,
        girl_id: girlId,
        course_id: courseId,
        channel: channel || 'manual',
        customer: {
          name: custName || 'ゲスト',
          phone: custPhone || '',
        },
        option_ids: optionIds,
        manual_adjustment: Number(manualAdjustment ?? 0),
      }

      const res = await fetch(`/api/admin/reservations/${reservation.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (res.status === 409) {
        setSaveError('予約時間が重複しています（TIME_CONFLICT）')
        return
      }

      if (!res.ok) {
        setSaveError('保存に失敗しました（UPDATE_FAILED）')
        return
      }

      setSaveOkMsg('保存しました')
      // 最新を再取得（Server Component側のfetch更新）
      router.refresh()
    } catch {
      setSaveError('保存に失敗しました（SERVER_ERROR）')
    } finally {
      setIsSaving(false)
      window.setTimeout(() => setSaveOkMsg(null), 2000)
    }
  }

  // ====== UI ======
  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8 pb-20 text-gray-900">
      {/* HEADER */}
      <div className="flex justify-between items-center border-b pb-4">
        <h1 className="text-xl font-bold tracking-wide">予約詳細</h1>
        <button
          onClick={() => router.back()}
          className="text-gray-400 hover:text-black text-2xl leading-none transition-colors"
        >
          ×
        </button>
      </div>

      {/* 保存バー */}
      <section className="bg-white border rounded p-4 shadow-sm flex items-center justify-between gap-3">
        <div className="text-sm">
          <span className="text-gray-500 mr-2">状態:</span>
          <span className={`text-xs px-2 py-0.5 rounded font-bold ${getStatusStyle(reservation.status)}`}>
            {getStatusLabel(reservation.status)}
          </span>
          {isLoadingMasters && <span className="ml-3 text-xs text-gray-400">マスタ読込中...</span>}
        </div>

        <div className="flex items-center gap-2">
          {saveError && <span className="text-xs text-red-600 font-bold">{saveError}</span>}
          {saveOkMsg && <span className="text-xs text-green-700 font-bold">{saveOkMsg}</span>}

          <button
            onClick={handleSaveAll}
            disabled={isSaving}
            className="px-5 py-2 text-xs bg-black text-white rounded hover:bg-gray-800 disabled:bg-gray-300 font-bold transition-all shadow-sm"
          >
            {isSaving ? '保存中...' : '変更を保存'}
          </button>
        </div>
      </section>

      {/* 顧客情報（編集フォーム） */}
      <section className="bg-white border rounded p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">顧客情報</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs text-gray-400 font-medium mb-1">会員ID</div>
            <div className="font-bold">{customer?.member_no ?? '-'}</div>
          </div>

          <div>
            <div className="text-xs text-gray-400 font-medium mb-1">予約経由</div>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm bg-white"
            >
              <option value="manual">手動</option>
              <option value="phone">電話</option>
              <option value="web">Web予約</option>
              <option value="line">LINE</option>
            </select>
            <div className="text-[11px] text-gray-400 mt-1">
              現在: {channelLabel(reservation.channel)}
            </div>
          </div>

          <div>
            <div className="text-xs text-gray-400 font-medium mb-1">名前</div>
            <input
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm"
              placeholder="ゲスト"
            />
          </div>

          <div className="relative">
            <div className="text-xs text-gray-400 font-medium mb-1">電話</div>
            <input
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm"
              placeholder="090..."
              autoComplete="off"
            />

            {/* サジェスト（APIが無いなら表示されないだけ） */}
            {(isSuggesting || suggestions.length > 0) && (
              <div className="absolute z-20 mt-1 w-full bg-white border rounded shadow-sm overflow-hidden">
                {isSuggesting && (
                  <div className="px-3 py-2 text-xs text-gray-400">検索中...</div>
                )}
                {suggestions.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => applySuggestion(c)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                  >
                    <div className="font-bold text-gray-800">{c.phone}</div>
                    <div className="text-xs text-gray-500">{c.name ?? 'ゲスト'}</div>
                  </button>
                ))}
                {!isSuggesting && suggestions.length === 0 && (
                  <div className="px-3 py-2 text-xs text-gray-400">一致候補なし</div>
                )}
              </div>
            )}

            <div className="text-[11px] text-gray-400 mt-1">
              3文字以上で候補表示（例: 0901940）
            </div>
          </div>
        </div>

        {stats && (
          <div className="flex gap-6 pt-4 border-t text-sm">
            <div className="flex flex-col">
              <span className="text-xs text-gray-400 font-medium">累計来店</span>
              <span className="font-bold">{stats.visit_count ?? 0}回</span>
            </div>
            <div className={`flex flex-col ${isHighCancel ? 'text-red-600' : ''}`}>
              <span className="text-xs text-gray-400 font-medium">キャンセル</span>
              <span className="font-bold">{stats.cancel_count ?? 0}回</span>
            </div>
            <div className="flex flex-col text-red-700 font-bold">
              <span className="text-xs text-gray-400 font-medium">無断欠席</span>
              <span>{stats.no_show_count ?? 0}回</span>
            </div>
          </div>
        )}
      </section>

      {/* NGキャスト警告 */}
      {ngGirls.length > 0 && (
        <section className="bg-red-50 border border-red-200 rounded p-5">
          <h3 className="text-sm font-bold text-red-700 flex items-center gap-2">
            ⚠️ NGキャスト設定あり
          </h3>
          <div className="flex flex-wrap gap-2 mt-3">
            {ngGirls.map((g: any) => (
              <span
                key={g.id}
                className="bg-red-600 text-white text-xs px-2.5 py-1 rounded-full shadow-sm"
              >
                {g.name}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* 予約内容（完全編集フォーム） */}
      <section className="bg-white border rounded p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">予約内容</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-xs text-gray-400 font-medium mb-1">開始</div>
            <input
              type="datetime-local"
              value={startLocal}
              onChange={(e) => setStartLocal(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="text-xs text-gray-400 font-medium mb-1">終了</div>
            <input
              type="datetime-local"
              value={endLocal}
              onChange={(e) => setEndLocal(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="text-xs text-gray-400 font-medium mb-1">指名（キャスト）</div>
            <select
              value={girlId ?? ''}
              onChange={(e) => setGirlId(e.target.value ? e.target.value : null)}
              className="w-full border rounded px-3 py-2 text-sm bg-white"
            >
              <option value="">フリー（指名なし）</option>
              {girls.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-xs text-gray-400 font-medium mb-1">コース</div>
            <select
              value={courseId ?? ''}
              onChange={(e) => setCourseId(e.target.value ? e.target.value : null)}
              className="w-full border rounded px-3 py-2 text-sm bg-white"
            >
              <option value="">未選択</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}（¥{Number(c.base_price ?? 0).toLocaleString()}）
                </option>
              ))}
            </select>

            {/* スナップショット表示（DBに入ってるならここに出る） */}
            {(reservation.course_name || reservation.price) && (
              <div className="mt-2 text-xs text-gray-500">
                現スナップショット: {reservation.course_name ?? '-'} / ¥
                {Number(reservation.price ?? 0).toLocaleString()}
              </div>
            )}
          </div>
        </div>

        {/* オプション */}
        <div className="border-t pt-4">
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold text-gray-700">オプション</div>
            <div className="text-xs text-gray-400">
              {girlId ? '選択キャスト対応のみ表示' : '※指名が無いと選べません'}
            </div>
          </div>

          {girlId && availableOptions.length === 0 && (
            <div className="text-sm text-gray-400 italic mt-2">このキャストで選べるオプションはありません</div>
          )}

          {girlId && availableOptions.length > 0 && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
              {availableOptions.map((o) => {
                const checked = optionIds.includes(o.id)
                return (
                  <label key={o.id} className="flex items-center gap-2 border rounded px-3 py-2 text-sm hover:bg-gray-50">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const next = e.target.checked
                        setOptionIds((prev) => {
                          if (next) return Array.from(new Set([...prev, o.id]))
                          return prev.filter((id) => id !== o.id)
                        })
                      }}
                    />
                    <div className="flex-1">
                      <div className="font-medium">{o.name}</div>
                      <div className="text-xs text-gray-500">¥{Number(o.price ?? 0).toLocaleString()}</div>
                    </div>
                  </label>
                )
              })}
            </div>
          )}
        </div>

        {/* 手動調整 */}
        <div className="border-t pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="text-xs text-gray-400 font-medium mb-1">店舗手動調整（±）</div>
            <input
              type="number"
              value={manualAdjustment}
              onChange={(e) => setManualAdjustment(Number(e.target.value || 0))}
              className="w-full border rounded px-3 py-2 text-sm"
              placeholder="0"
            />
            <div className="text-[11px] text-gray-400 mt-1">
              例: -1000（割引） / +1000（追加）
            </div>
          </div>

          <div className="bg-gray-50 border rounded p-4">
            <div className="text-xs text-gray-500">金額プレビュー（保存前）</div>
            <div className="mt-2 text-sm space-y-1">
              <div className="flex justify-between">
                <span>コース</span>
                <span>¥{Number(basePrice ?? 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>オプション</span>
                <span>¥{Number(optionTotal ?? 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>手動調整</span>
                <span>¥{Number(manualAdjustment ?? 0).toLocaleString()}</span>
              </div>
              <div className="border-t pt-2 flex justify-between font-bold">
                <span>合計</span>
                <span>¥{Number(previewTotal ?? 0).toLocaleString()}</span>
              </div>
            </div>

            <div className="text-[11px] text-gray-400 mt-2">
              最終確定はAPI側で再計算して保存（安全）
            </div>
          </div>
        </div>

        {/* 表示だけ：現在の確定総額 */}
        <div className="text-sm">
          <span className="text-gray-400 mr-2 font-medium">現在の確定総額:</span>
          <span className="text-xl font-extrabold">
            ¥{Number(reservation.total_price ?? 0).toLocaleString()}
          </span>
        </div>
      </section>

      {/* ステータス操作ボタン */}
      <ReservationStatusSection reservationId={reservation.id} currentStatus={reservation.status} />

      {/* 店舗メモ */}
      <section className="bg-white border rounded p-5 shadow-sm">
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">店舗メモ</h2>
        <textarea
          value={shopMemo}
          onChange={(e) => setShopMemo(e.target.value)}
          rows={3}
          className="w-full border rounded p-3 text-sm outline-none bg-yellow-50/20 focus:ring-1 focus:ring-gray-300 transition-shadow"
          placeholder="アレルギー、性格、接客時の注意点など..."
        />
        <div className="flex justify-end mt-2">
          <button
            onClick={handleSaveMemo}
            disabled={isSavingMemo}
            className="px-8 py-2 text-xs bg-black text-white rounded hover:bg-gray-800 disabled:bg-gray-300 font-bold transition-all shadow-sm"
          >
            {isSavingMemo ? '保存中...' : 'メモを保存する'}
          </button>
        </div>
      </section>

      {/* 来店履歴 */}
      <section className="bg-white border rounded p-5 shadow-sm">
        <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 flex justify-between items-center">
          <span>来店履歴</span>
          <span className="text-xs font-normal bg-gray-100 px-2 py-0.5 rounded text-gray-500">
            {visitLogs.length}件
          </span>
        </h2>

        {visitLogs.length === 0 ? (
          <div className="text-sm text-gray-400 italic py-2">履歴はありません</div>
        ) : (
          <div className="space-y-0 border-t">
            {visitLogs.map((v: any) => (
              <div
                key={v.id}
                className="border-b py-4 text-sm last:border-0 hover:bg-gray-50/50 transition-colors"
              >
                <div className="flex justify-between items-start mb-1.5">
                  <span className="font-bold text-gray-700">
                    {dayjs(v.visit_date).tz(TIMEZONE).format('YYYY/MM/DD')}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded font-bold shadow-sm ${getStatusStyle(v.status)}`}>
                    {getStatusLabel(v.status)}
                  </span>
                </div>
                <div className="text-gray-600 flex items-center gap-2">
                  <span className="text-xs text-gray-400">担当:</span>
                  <span className="font-medium">{v.girl_name}</span>
                </div>
                {v.cancel_reason && (
                  <div className="text-red-600 text-xs mt-2 bg-red-50 p-2 rounded-md border border-red-100 inline-block">
                    <span className="font-bold mr-1">理由:</span> {v.cancel_reason}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
