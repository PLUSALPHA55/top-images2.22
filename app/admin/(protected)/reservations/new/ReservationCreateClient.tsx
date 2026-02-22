'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import dayjs from 'dayjs'

type Girl = { id: string; name: string }

type Course = {
  id: string
  name: string
  duration_minutes: number
  base_price: number
  nomination_fee_free: number
  nomination_fee_nomination: number
  nomination_fee_main: number
}

type Option = {
  id: string
  name: string
  price: number
  duration_minutes: number | null
}

type CreateDataResponse = {
  shop_id: string
  girls: Girl[]
  courses: Course[]
  optionsByGirl: Record<string, Option[]>
}

type NominationType = 'free' | 'nomination' | 'main'

const FREE_GIRL_VALUE = '__free__' as const

function formatYen(n: number) {
  return new Intl.NumberFormat('ja-JP').format(n)
}

function clampInt(value: unknown, fallback = 0) {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value)
  return fallback
}

function snapTo5Min(d: dayjs.Dayjs) {
  const m = d.minute()
  return d.minute(m - (m % 5)).second(0).millisecond(0)
}

function pillClass(active: boolean) {
  return [
    'inline-flex items-center justify-center rounded-full border px-4 py-2 text-sm font-bold transition',
    active
      ? 'border-sky-300 bg-sky-100 text-sky-900'
      : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50',
  ].join(' ')
}

function pillClassSmall(active: boolean) {
  return [
    'inline-flex items-center justify-center rounded-full border px-3 py-1.5 text-sm font-bold transition',
    active
      ? 'border-sky-300 bg-sky-100 text-sky-900'
      : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50',
  ].join(' ')
}

export default function ReservationCreateClient() {
  const router = useRouter()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [shopId, setShopId] = useState<string>('')

  const [girls, setGirls] = useState<Girl[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [optionsByGirl, setOptionsByGirl] = useState<Record<string, Option[]>>({})

  // 入力
  const [phone, setPhone] = useState('') // 管理画面手入力では任意（台帳）
  const [name, setName] = useState('')

  const [girlId, setGirlId] = useState<string>(FREE_GIRL_VALUE)
  const [courseId, setCourseId] = useState<string>('')

  const [nominationType, setNominationType] = useState<NominationType>('free')
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([])

  const [startAt, setStartAt] = useState<string>('') // datetime-local
  const [manualAdjust, setManualAdjust] = useState<number>(0)

  const [submitting, setSubmitting] = useState(false)

  // 出勤フィルタ用（開始日時に出勤してるキャストだけ）
  const [shiftFilteredGirlIds, setShiftFilteredGirlIds] = useState<Set<string> | null>(null)

  /* =========================
     初期データ取得
  ========================= */
  useEffect(() => {
    let mounted = true

    const run = async () => {
      try {
        setLoading(true)
        setLoadError(null)

        const res = await fetch('/api/admin/reservations/create-data', {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        })

        if (!res.ok) {
          const j = await res.json().catch(() => null)
          throw new Error(j?.error ?? 'create-data fetch failed')
        }

        const data = (await res.json()) as CreateDataResponse
        if (!mounted) return

        setShopId(data.shop_id)
        setGirls(data.girls ?? [])
        setCourses(data.courses ?? [])
        setOptionsByGirl(data.optionsByGirl ?? {})

        // コース初期選択（必須）
        const firstCourse = data.courses?.[0]?.id ?? ''
        setCourseId(firstCourse)

        // 開始時刻の初期値：当日（今+5分、5分丸め）
        const now = snapTo5Min(dayjs().add(5, 'minute'))
        setStartAt(now.format('YYYY-MM-DDTHH:mm'))
      } catch (e: any) {
        if (!mounted) return
        setLoadError(e?.message ?? 'failed_to_load')
      } finally {
        if (!mounted) return
        setLoading(false)
      }
    }

    run()
    return () => {
      mounted = false
    }
  }, [])

  /* =========================
     過去の開始日時は禁止（ガード）
  ========================= */
  const minStartAt = useMemo(() => {
    // “過去を入れられない”＝現在より前は禁止
    return dayjs().format('YYYY-MM-DDTHH:mm')
  }, [])

  const safeSetStartAt = (next: string) => {
    if (!next) return setStartAt('')
    const now = dayjs()
    const d = dayjs(next)
    if (d.isValid() && d.isBefore(now)) {
      // 事故防止：過去を入れたら今に戻す
      const snapped = snapTo5Min(now.add(5, 'minute'))
      setStartAt(snapped.format('YYYY-MM-DDTHH:mm'))
      return
    }
    setStartAt(next)
  }

  /* =========================
     開始日時に出勤してるキャストだけ表示
     - shifts API が無い/形式違いでも UI が死なないようにフォールバック
  ========================= */
  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (!startAt) {
        setShiftFilteredGirlIds(null)
        return
      }

      try {
        // 期待：GET /api/admin/shifts?at=YYYY-MM-DDTHH:mm
        // レスポンス例：
        // { girl_ids: string[] } または { shifts: { girl_id: string }[] }
        const res = await fetch(`/api/admin/shifts?at=${encodeURIComponent(startAt)}`, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' },
        })

        if (!res.ok) {
          // shifts APIが未対応でも予約作成UIは使えるようにする
          if (!cancelled) setShiftFilteredGirlIds(null)
          return
        }

        const j = await res.json().catch(() => null)
        if (!j) {
          if (!cancelled) setShiftFilteredGirlIds(null)
          return
        }

        const ids: string[] =
          Array.isArray(j.girl_ids)
            ? j.girl_ids
            : Array.isArray(j.shifts)
              ? j.shifts.map((s: any) => s?.girl_id).filter(Boolean)
              : []

        if (!cancelled) setShiftFilteredGirlIds(new Set(ids))
      } catch {
        if (!cancelled) setShiftFilteredGirlIds(null)
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [startAt])

  /* =========================
     選択データ
  ========================= */
  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === courseId) ?? null,
    [courses, courseId]
  )

  const isFreeGirl = girlId === FREE_GIRL_VALUE

  // 開始日時に出勤してるキャストだけ（shiftFilteredGirlIds が null の場合は全員）
  const visibleGirls = useMemo(() => {
    if (!shiftFilteredGirlIds) return girls
    return girls.filter((g) => shiftFilteredGirlIds.has(g.id))
  }, [girls, shiftFilteredGirlIds])

  const availableOptions = useMemo(() => {
    if (isFreeGirl) return []
    if (!girlId) return []
    return optionsByGirl[girlId] ?? []
  }, [girlId, optionsByGirl, isFreeGirl])

  const selectedOptions = useMemo(() => {
    if (selectedOptionIds.length === 0) return []
    const map = new Map(availableOptions.map((o) => [o.id, o]))
    return selectedOptionIds.map((id) => map.get(id)).filter(Boolean) as Option[]
  }, [selectedOptionIds, availableOptions])

  // キャスト変更時：選択済みオプションを対応範囲に自動で絞る（事故防止）
  useEffect(() => {
    if (isFreeGirl) {
      setSelectedOptionIds([])
      return
    }
    if (!girlId) {
      setSelectedOptionIds([])
      return
    }
    const allowed = new Set((optionsByGirl[girlId] ?? []).map((o) => o.id))
    setSelectedOptionIds((prev) => prev.filter((id) => allowed.has(id)))
  }, [girlId, optionsByGirl, isFreeGirl])

  /* =========================
     自動計算：終了時間
  ========================= */
  const endAt = useMemo(() => {
    if (!startAt || !selectedCourse) return ''
    const baseMinutes = clampInt(selectedCourse.duration_minutes, 0)
    const optionMinutes = selectedOptions.reduce(
      (sum, o) => sum + clampInt(o.duration_minutes ?? 0, 0),
      0
    )
    const totalMinutes = baseMinutes + optionMinutes
    return dayjs(startAt).add(totalMinutes, 'minute').format('YYYY-MM-DDTHH:mm')
  }, [startAt, selectedCourse, selectedOptions])

  /* =========================
     自動計算：合計金額
  ========================= */
  const nominationFee = useMemo(() => {
    if (!selectedCourse) return 0
    if (nominationType === 'nomination') return clampInt(selectedCourse.nomination_fee_nomination, 0)
    if (nominationType === 'main') return clampInt(selectedCourse.nomination_fee_main, 0)
    return clampInt(selectedCourse.nomination_fee_free, 0)
  }, [selectedCourse, nominationType])

  const optionsTotal = useMemo(
    () => selectedOptions.reduce((sum, o) => sum + clampInt(o.price, 0), 0),
    [selectedOptions]
  )

  const totalPrice = useMemo(() => {
    if (!selectedCourse) return 0
    const base = clampInt(selectedCourse.base_price, 0)
    const manual = clampInt(manualAdjust, 0)
    const total = base + nominationFee + optionsTotal + manual
    return total < 0 ? 0 : total
  }, [selectedCourse, nominationFee, optionsTotal, manualAdjust])

  /* =========================
     送信
  ========================= */
  const canSubmit = useMemo(() => {
    if (loading || submitting) return false
    if (!shopId) return false
    if (!startAt) return false
    if (!endAt) return false
    if (!courseId) return false
    // キャストは「フリー」もOK
    if (!girlId) return false
    return true
  }, [loading, submitting, shopId, startAt, endAt, courseId, girlId])

  const toggleOption = (id: string) => {
    setSelectedOptionIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const submit = async () => {
    if (!canSubmit) {
      alert('必須項目（開始日時/コース/キャスト）を入力してください')
      return
    }

    try {
      setSubmitting(true)

      const payload = {
        shop_id: shopId,
        phone: phone.trim() || null, // 管理画面手動は任意（台帳）
        name: name.trim() || null,
        girl_id: isFreeGirl ? null : girlId,
        course_id: courseId,
        start_time: startAt,
        end_time: endAt,
        total_price: totalPrice,
        status: 'confirmed',
        channel: 'manual',
        is_admin_force: true,
        // option ids は次（reservation_options）で登録する前提
        // selected_option_ids: selectedOptionIds,
        nomination_type: nominationType, // 使うならサーバ側で拾う（未使用なら無視されてもOK）
        manual_adjust: manualAdjust, // 同上（未使用なら無視されてもOK）
      }

      const res = await fetch('/api/admin/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const j = await res.json().catch(() => null)
        throw new Error(j?.error ?? '予約作成に失敗しました')
      }

      router.push('/admin/reservations')
      router.refresh()
    } catch (e: any) {
      console.error('[ReservationCreate]', e)
      alert(e?.message ?? '予約作成に失敗しました')
    } finally {
      setSubmitting(false)
    }
  }

  /* =========================
     表示
  ========================= */
  if (loading) {
    return (
      <div className="p-6">
        <div className="mx-auto max-w-2xl rounded-2xl border bg-white p-6 shadow-sm">
          <div className="text-lg font-extrabold text-gray-900">予約の新規作成</div>
          <div className="mt-4 text-sm text-gray-500">読み込み中...</div>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="p-6">
        <div className="mx-auto max-w-2xl rounded-2xl border bg-white p-6 shadow-sm">
          <div className="text-lg font-extrabold text-gray-900">予約の新規作成</div>
          <div className="mt-3 text-sm text-red-600">読み込みに失敗：{loadError}</div>
          <button
            onClick={() => location.reload()}
            className="mt-4 inline-flex items-center justify-center rounded-xl bg-black px-4 py-2 text-sm font-extrabold text-white hover:bg-gray-800"
          >
            再読み込み
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-gray-900">予約の新規作成</h1>
            <p className="mt-1 text-sm text-gray-500">終了日時・合計金額は自動計算（手入力なし）</p>
          </div>

          <button
            onClick={() => router.back()}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-50"
          >
            戻る
          </button>
        </div>

        <div className="rounded-2xl border bg-white shadow-sm">
          <div className="border-b px-6 py-4">
            <div className="text-sm font-extrabold text-gray-900">予約内容</div>
          </div>

          <div className="px-6 py-5 space-y-6">
            {/* Start / End（最上段） */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-extrabold text-gray-700">開始日時（必須）</label>
                <input
                  type="datetime-local"
                  step={60} // 分単位（30分刻みは絶対NG）
                  min={minStartAt}
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-bold text-gray-900 outline-none focus:ring-2 focus:ring-sky-200"
                  value={startAt}
                  onChange={(e) => safeSetStartAt(e.target.value)}
                />
                <p className="mt-1 text-xs text-gray-500">過去の日時は選べません</p>
              </div>

              <div>
                <label className="block text-sm font-extrabold text-gray-700">終了日時（自動）</label>
                <div className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-mono font-bold text-gray-900">
                  {endAt ? endAt.replace('T', ' ') : '—'}
                </div>
                <p className="mt-1 text-xs text-gray-500">「コース時間 + 延長オプション」で自動計算</p>
              </div>
            </div>

            {/* Phone / Name */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-extrabold text-gray-700">電話番号（任意・飛び込みOK）</label>
                <input
                  type="tel"
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-bold text-gray-900 outline-none focus:ring-2 focus:ring-sky-200"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09012345678（未入力可）"
                />
                <p className="mt-1 text-xs text-gray-500">
                  電話番号があると顧客統合・LTV集計・NG管理が自動で効きます
                </p>
              </div>

              <div>
                <label className="block text-sm font-extrabold text-gray-700">顧客名（任意）</label>
                <input
                  type="text"
                  className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-bold text-gray-900 outline-none focus:ring-2 focus:ring-sky-200"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="未入力は「ゲスト」扱い"
                />
              </div>
            </div>

            {/* Girl */}
            <div>
              <label className="block text-sm font-extrabold text-gray-700">キャスト（必須）</label>
              <select
                className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-bold text-gray-900 outline-none focus:ring-2 focus:ring-sky-200"
                value={girlId}
                onChange={(e) => setGirlId(e.target.value)}
              >
                <option value={FREE_GIRL_VALUE}>フリー（指名なし）</option>
                {visibleGirls.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>

              <div className="mt-2 text-xs text-gray-500">
                {shiftFilteredGirlIds ? '開始日時に出勤中のキャストのみ表示' : '（出勤フィルタ未取得のため全キャスト表示）'}
              </div>
            </div>

            {/* Course */}
            <div>
              <label className="block text-sm font-extrabold text-gray-700">コース（必須）</label>
              <select
                className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-bold text-gray-900 outline-none focus:ring-2 focus:ring-sky-200"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
              >
                <option value="" disabled>
                  選択してください
                </option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}（{c.duration_minutes}分 / ¥{formatYen(c.base_price)}）
                  </option>
                ))}
              </select>
            </div>

            {/* Nomination */}
            <div>
              <div className="text-sm font-extrabold text-gray-700">指名区分（必須）</div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  className={pillClass(nominationType === 'free')}
                  onClick={() => setNominationType('free')}
                >
                  フリー +¥{formatYen(selectedCourse?.nomination_fee_free ?? 0)}
                </button>
                <button
                  type="button"
                  className={pillClass(nominationType === 'nomination')}
                  onClick={() => setNominationType('nomination')}
                >
                  指名 +¥{formatYen(selectedCourse?.nomination_fee_nomination ?? 0)}
                </button>
                <button
                  type="button"
                  className={pillClass(nominationType === 'main')}
                  onClick={() => setNominationType('main')}
                >
                  本指名 +¥{formatYen(selectedCourse?.nomination_fee_main ?? 0)}
                </button>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                指名料金：フリー ¥{formatYen(selectedCourse?.nomination_fee_free ?? 0)} / 指名 ¥{formatYen(selectedCourse?.nomination_fee_nomination ?? 0)} / 本指名 ¥{formatYen(selectedCourse?.nomination_fee_main ?? 0)}
              </p>
            </div>

            {/* Options */}
            <div>
              <div className="flex items-center justify-between">
                <div className="text-sm font-extrabold text-gray-700">オプション（キャスト対応のみ表示）</div>
                <div className="text-xs text-gray-500">{selectedOptions.length}件選択中</div>
              </div>

              <div className="mt-3 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                {isFreeGirl ? (
                  <div className="text-sm font-bold text-gray-600">フリーの場合、オプションは選択できません</div>
                ) : availableOptions.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {availableOptions.map((o) => {
                      const active = selectedOptionIds.includes(o.id)
                      return (
                        <button
                          key={o.id}
                          type="button"
                          className={pillClassSmall(active)}
                          onClick={() => toggleOption(o.id)}
                        >
                          {o.name}
                          <span className="ml-2 text-xs font-extrabold">
                            +¥{formatYen(o.price)}
                            {o.duration_minutes ? ` / +${o.duration_minutes}分` : ''}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="text-sm font-bold text-gray-600">このキャストは対応オプションが設定されていません</div>
                )}
              </div>
            </div>

            {/* Manual Adjust */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-extrabold text-gray-700">店舗手動調整（±）</label>
                <div className="mt-1 relative">
                  <span className="absolute left-3 top-2.5 text-gray-400">¥</span>
                  <input
                    type="number"
                    step={100}
                    className="w-full rounded-xl border border-gray-200 bg-white pl-7 pr-3 py-2.5 text-sm font-mono font-bold text-gray-900 outline-none focus:ring-2 focus:ring-sky-200"
                    value={manualAdjust}
                    onChange={(e) => setManualAdjust(Number(e.target.value))}
                    placeholder="例：-1000 / +2000"
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500">値引き/追加料金など、店舗側の最終調整</p>
              </div>

              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-extrabold text-gray-900">内訳</div>
                  <div className="text-xs text-gray-500">自動計算</div>
                </div>

                <div className="mt-3 space-y-1 text-xs font-bold text-gray-700">
                  <div className="flex justify-between">
                    <span>コース</span>
                    <span>¥{formatYen(selectedCourse?.base_price ?? 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>指名</span>
                    <span>¥{formatYen(nominationFee)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>オプション</span>
                    <span>¥{formatYen(optionsTotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>手動調整</span>
                    <span>¥{formatYen(clampInt(manualAdjust, 0))}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Total（最下段：確定ボタンより上） */}
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-extrabold text-gray-900">総額</div>
                <div className="text-2xl font-black text-gray-900">¥{formatYen(totalPrice)}</div>
              </div>
              <p className="mt-2 text-xs font-bold text-gray-500">
                ※ 終了日時は「コース時間 + 延長オプション」で自動計算
              </p>
            </div>
          </div>

          <div className="border-t px-6 py-4 flex items-center gap-3">
            <button
              disabled={!canSubmit}
              onClick={submit}
              className="flex-1 rounded-2xl bg-black px-4 py-3 text-sm font-black text-white hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? '登録中…' : '予約を確定する'}
            </button>

            <button
              onClick={() => router.back()}
              className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-extrabold text-gray-700 hover:bg-gray-50"
            >
              キャンセル
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
