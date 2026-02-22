'use client'

import { useMemo, useRef, useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import type { ShopProfile } from '@/types/admin/shop-profile'

import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  useSortable,
  arrayMove,
  rectSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

type Props = {
  shopId: string
  initialData: ShopProfile | null
}

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

/* ===============================
   定数
================================= */
const PREFECTURES = [
  '北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県',
  '茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県',
  '新潟県','富山県','石川県','福井県','山梨県','長野県',
  '岐阜県','静岡県','愛知県','三重県',
  '滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県',
  '鳥取県','島根県','岡山県','広島県','山口県',
  '徳島県','香川県','愛媛県','高知県',
  '福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県',
] as const

const SHOP_TYPES = ['店舗型', 'マンション型', '出張'] as const
const CARD_BRANDS = ['Visa','Mastercard','American Express','JCB','Diners Club'] as const
const QR_BRANDS = ['PayPay','楽天ペイ','メルペイ','au PAY'] as const

const TIME_OPTIONS = Array.from({ length: 48 }).map((_, i) => {
  const h = Math.floor(i / 2).toString().padStart(2, '0')
  const m = i % 2 === 0 ? '00' : '30'
  return `${h}:${m}`
})

type Toast =
  | { kind: 'none' }
  | { kind: 'saving' }
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string }

function uniq(arr: string[]): string[] {
  return Array.from(new Set(arr))
}

function clampMax3(arr: string[]): string[] {
  return arr.slice(0, 3)
}

function toNullableString(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s.length ? s : null
}

function isAllowed<T extends readonly string[]>(v: string, allowed: T): v is T[number] {
  return (allowed as readonly string[]).includes(v)
}

/* ===============================
   画像変換（WebP）＋3サイズ生成
   - lg: max 1600
   - md: max 800
   - sm: max 320
================================= */
type ImageSizes = {
  lg: Blob
  md: Blob
  sm: Blob
}

async function fileToWebpSizes(file: File): Promise<ImageSizes> {
  const bitmap = await createImageBitmap(file)

  const make = async (maxW: number): Promise<Blob> => {
    const scale = Math.min(1, maxW / bitmap.width)
    const w = Math.max(1, Math.round(bitmap.width * scale))
    const h = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h

    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('CANVAS_CONTEXT_FAILED')

    ctx.drawImage(bitmap, 0, 0, w, h)

    const blob: Blob | null = await new Promise((resolve) => {
      canvas.toBlob(
        (b) => resolve(b),
        'image/webp',
        0.86
      )
    })

    if (!blob) throw new Error('WEBP_CONVERT_FAILED')
    return blob
  }

  const [lg, md, sm] = await Promise.all([make(1600), make(800), make(320)])
  return { lg, md, sm }
}

/* ===============================
   Storage upload
   path: shops/{shopId}/store/{kind}/{size}/{fileId}.webp
================================= */
type UploadResult = { lgUrl: string; mdUrl: string; smUrl: string }

function randomId(): string {
  // crypto がない環境を避ける（ブラウザなので基本ある）
  const c = typeof crypto !== 'undefined' ? crypto : null
  if (c?.randomUUID) return c.randomUUID()
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`
}

async function uploadWebp3(
  shopId: string,
  kind: 'icon' | 'cover',
  webp: ImageSizes
): Promise<UploadResult> {
  const fileId = randomId()

  const base = `shops/${shopId}/store/${kind}`
  const lgPath = `${base}/lg/${fileId}.webp`
  const mdPath = `${base}/md/${fileId}.webp`
  const smPath = `${base}/sm/${fileId}.webp`

  const up = async (path: string, blob: Blob) => {
    const { error } = await supabase.storage
      .from('shop-images')
      .upload(path, blob, {
        contentType: 'image/webp',
        upsert: true,
      })
    if (error) throw error
    const { data } = supabase.storage.from('shop-images').getPublicUrl(path)
    return data.publicUrl
  }

  const [lgUrl, mdUrl, smUrl] = await Promise.all([
    up(lgPath, webp.lg),
    up(mdPath, webp.md),
    up(smPath, webp.sm),
  ])

  return { lgUrl, mdUrl, smUrl }
}

/* ===============================
   Brand toggle helper
================================= */
function toggleInArray(current: string[], value: string): string[] {
  const exists = current.includes(value)
  return exists ? current.filter((x) => x !== value) : [...current, value]
}

/* ===============================
   Main
================================= */
export default function StoreClient({ shopId, initialData }: Props) {
  const [form, setForm] = useState<ShopProfile>(() => ({
  id: initialData?.id,
  shop_id: shopId,

  name: initialData?.name ?? null,
  area: initialData?.area ?? null,
  shop_type: initialData?.shop_type ?? null,
  address: initialData?.address ?? null,

  phone: initialData?.phone ?? null,
  email: initialData?.email ?? null,
  line_contact: initialData?.line_contact ?? null,

  icon_url: initialData?.icon_url ?? null,
  icon_url_md: initialData?.icon_url_md ?? null,
  icon_url_sm: initialData?.icon_url_sm ?? null,

  cover_urls: initialData?.cover_urls ?? [],
  cover_urls_md: initialData?.cover_urls_md ?? [],
  cover_urls_sm: initialData?.cover_urls_sm ?? [],

  catch_copy: initialData?.catch_copy ?? null,
  description: initialData?.description ?? null,

  // 🔥 秒を削る（超重要）
  business_from: initialData?.business_from
    ? initialData.business_from.slice(0, 5)
    : null,
  business_to: initialData?.business_to
    ? initialData.business_to.slice(0, 5)
    : null,
  reception_from: initialData?.reception_from
    ? initialData.reception_from.slice(0, 5)
    : null,
  reception_to: initialData?.reception_to
    ? initialData.reception_to.slice(0, 5)
    : null,

  regular_holiday: initialData?.regular_holiday ?? null,

  payment_cash: initialData?.payment_cash ?? false,
  payment_card: initialData?.payment_card ?? false,
  card_fee_percent: initialData?.card_fee_percent ?? 0,
  payment_qr: initialData?.payment_qr ?? false,

  card_brands: initialData?.card_brands ?? [],
  qr_brands: initialData?.qr_brands ?? [],

  sns_x: initialData?.sns_x ?? null,
  sns_instagram: initialData?.sns_instagram ?? null,
  sns_line_id: initialData?.sns_line_id ?? null,
  sns_bluesky: initialData?.sns_bluesky ?? null,
  sns_facebook: initialData?.sns_facebook ?? null,

  created_at: initialData?.created_at,
  updated_at: initialData?.updated_at,
}))


  const [toast, setToast] = useState<Toast>({ kind: 'none' })
  const toastTimerRef = useRef<number | null>(null)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  const update = <K extends keyof ShopProfile>(key: K, value: ShopProfile[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const showToast = (next: Toast) => {
    setToast(next)
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
    if (next.kind === 'success' || next.kind === 'error') {
      toastTimerRef.current = window.setTimeout(() => {
        setToast({ kind: 'none' })
      }, 2600)
    }
  }

  /* ===============================
     画像：アイコン（1枚）
  ================================= */
  const onPickIcon = async (file: File) => {
    try {
      showToast({ kind: 'saving' })
      const webp = await fileToWebpSizes(file)
      const uploaded = await uploadWebp3(shopId, 'icon', webp)

      update('icon_url', uploaded.lgUrl)
      update('icon_url_md', uploaded.mdUrl)
      update('icon_url_sm', uploaded.smUrl)

      showToast({ kind: 'success', message: 'アイコン画像を反映しました' })
    } catch {
      showToast({ kind: 'error', message: 'アイコン画像のアップロードに失敗しました' })
    }
  }

  /* ===============================
     画像：カバー（最大3枚）
     - pick -> webp3 -> upload -> 配列に追加
  ================================= */
  const onPickCovers = async (files: File[]) => {
    if (files.length === 0) return

    const remaining = Math.max(0, 3 - form.cover_urls.length)
    const toUpload = files.slice(0, remaining)
    if (toUpload.length === 0) return

    try {
      showToast({ kind: 'saving' })

      const results: UploadResult[] = []
      for (const f of toUpload) {
        const webp = await fileToWebpSizes(f)
        const uploaded = await uploadWebp3(shopId, 'cover', webp)
        results.push(uploaded)
      }

      const nextLg = clampMax3([...form.cover_urls, ...results.map(r => r.lgUrl)])
      const nextMd = clampMax3([...form.cover_urls_md, ...results.map(r => r.mdUrl)])
      const nextSm = clampMax3([...form.cover_urls_sm, ...results.map(r => r.smUrl)])

      update('cover_urls', nextLg)
      update('cover_urls_md', nextMd)
      update('cover_urls_sm', nextSm)

      showToast({ kind: 'success', message: 'カバー画像を反映しました' })
    } catch {
      showToast({ kind: 'error', message: 'カバー画像のアップロードに失敗しました' })
    }
  }

  const removeCover = (index: number) => {
    const nextLg = form.cover_urls.filter((_, i) => i !== index)
    const nextMd = form.cover_urls_md.filter((_, i) => i !== index)
    const nextSm = form.cover_urls_sm.filter((_, i) => i !== index)
    update('cover_urls', nextLg)
    update('cover_urls_md', nextMd)
    update('cover_urls_sm', nextSm)
  }

  /* ===============================
     D&D: cover_urls の並び替え
     - lg/md/sm を同じ順で動かす
  ================================= */
  const onDragEndCover = (e: DragEndEvent) => {
    const activeId = e.active.id
    const overId = e.over?.id
    if (!overId || activeId === overId) return

    const oldIndex = form.cover_urls.findIndex((u) => u === activeId)
    const newIndex = form.cover_urls.findIndex((u) => u === overId)
    if (oldIndex < 0 || newIndex < 0) return

    update('cover_urls', arrayMove(form.cover_urls, oldIndex, newIndex))
    update('cover_urls_md', arrayMove(form.cover_urls_md, oldIndex, newIndex))
    update('cover_urls_sm', arrayMove(form.cover_urls_sm, oldIndex, newIndex))
  }

/* ===============================
   保存
================================= */
const save = async () => {
  try {
    showToast({ kind: 'saving' })

    const cardBrands = form.payment_card ? uniq(form.card_brands) : []
    const qrBrands = form.payment_qr ? uniq(form.qr_brands) : []

    const payload = {
      ...form,

      // 🔥 時間を明示的に入れる（超重要）
      business_from: form.business_from ?? null,
      business_to: form.business_to ?? null,
      reception_from: form.reception_from ?? null,
      reception_to: form.reception_to ?? null,

      card_brands: cardBrands,
      qr_brands: qrBrands,
      cover_urls: clampMax3(form.cover_urls),
      cover_urls_md: clampMax3(form.cover_urls_md),
      cover_urls_sm: clampMax3(form.cover_urls_sm),

      // 文字列空白→null
      name: toNullableString(form.name),
      area: toNullableString(form.area),
      shop_type: toNullableString(form.shop_type),
      address: toNullableString(form.address),
      phone: toNullableString(form.phone),
      email: toNullableString(form.email),
      line_contact: toNullableString(form.line_contact),
      catch_copy: toNullableString(form.catch_copy),
      description: toNullableString(form.description),
      regular_holiday: toNullableString(form.regular_holiday),
      sns_x: toNullableString(form.sns_x),
      sns_instagram: toNullableString(form.sns_instagram),
      sns_line_id: toNullableString(form.sns_line_id),
      sns_bluesky: toNullableString(form.sns_bluesky),
      sns_facebook: toNullableString(form.sns_facebook),
    }

    console.log('PAYLOAD', payload)

    const res = await fetch('/api/admin/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) throw new Error('SAVE_FAILED')

    showToast({ kind: 'success', message: '保存しました' })
  } catch (e) {
    console.error(e)
    showToast({ kind: 'error', message: '保存に失敗しました' })
  }
}



  /* ===============================
     UI
  ================================= */
  const coverItems = useMemo(() => {
    // D&Dのidに「lgURL」を使う（同一の一意キーになる）
    return form.cover_urls
  }, [form.cover_urls])

  return (
    <div className="max-w-6xl space-y-10">
      <StickyToast toast={toast} />

      <h1 className="text-2xl font-bold">店舗情報</h1>

      {/* 基本情報 */}
      <Section title="基本情報">
        <Input label="店舗名" value={form.name} onChange={(v) => update('name', v)} />

        <Select
          label="掲載エリア"
          value={form.area}
          options={PREFECTURES as unknown as readonly string[]}
          onChange={(v) => update('area', v)}
        />

        <ButtonGroup
          label="店舗タイプ"
          options={SHOP_TYPES as unknown as readonly string[]}
          value={form.shop_type}
          onChange={(v) => update('shop_type', v)}
        />

        <Input label="住所" value={form.address} onChange={(v) => update('address', v)} />
      </Section>

      {/* お問い合わせ */}
      <Section title="お問い合わせ先">
        <Input label="電話番号" value={form.phone} onChange={(v) => update('phone', v)} />
        <Input label="メールアドレス" value={form.email} onChange={(v) => update('email', v)} />
        <Input label="LINE" value={form.line_contact} onChange={(v) => update('line_contact', v)} />
      </Section>

      {/* 店舗プロフィール */}
      <Section title="店舗プロフィール">
        {/* アイコン */}
        <div className="space-y-2">
          <div className="text-sm font-medium">アイコン画像（1枚）</div>
          <div className="flex items-center gap-4">
            <ThumbBox url={form.icon_url_sm ?? form.icon_url} emptyLabel="Empty" />
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void onPickIcon(f)
              }}
            />
          </div>
          <div className="text-xs text-gray-500">※WebP変換＋3サイズ生成（lg/md/sm）して保存</div>
        </div>

        {/* カバー */}
        <div className="space-y-2 pt-4">
          <div className="text-sm font-medium">集客用 カバー画像（最大3枚・ドラッグで並び替え）</div>

          <input
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => {
              const list = e.target.files
              if (!list) return
              const files = Array.from(list)
              void onPickCovers(files)
              e.currentTarget.value = ''
            }}
          />

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEndCover}>
            <SortableContext items={coverItems} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-3 gap-3">
                {/* 既存 */}
                {form.cover_urls.map((lgUrl, idx) => (
                  <CoverSortableCard
                    key={lgUrl}
                    id={lgUrl}
                    smUrl={form.cover_urls_sm[idx] ?? lgUrl}
                    onRemove={() => removeCover(idx)}
                  />
                ))}

                {/* 空枠（3枠固定） */}
                {Array.from({ length: Math.max(0, 3 - form.cover_urls.length) }).map((_, i) => (
                  <EmptyCard key={`empty-${i}`} />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          <div className="text-xs text-gray-500">
            ※選択した瞬間にプレビュー反映／保存ボタンでDBへ永続化
          </div>
        </div>

        <Input label="キャッチコピー" value={form.catch_copy} onChange={(v) => update('catch_copy', v)} />
        <Textarea label="お店の説明" value={form.description} onChange={(v) => update('description', v)} max={1000} />
      </Section>

      {/* 詳細情報 */}
      <Section title="詳細情報">
        <TimeRange
  label="営業時間"
  from={form.business_from}
  to={form.business_to}
  onChange={(from, to) => {
    update('business_from', from)
    update('business_to', to)
  }}
/>


        <TimeRange
  label="受付時間"
  from={form.reception_from}
  to={form.reception_to}
  onChange={(from, to) => {
    update('reception_from', from)
    update('reception_to', to)
  }}
/>


        <LimitedInput
          label="定休日"
          value={form.regular_holiday}
          max={40}
          onChange={(v) => update('regular_holiday', v)}
        />
      </Section>

      {/* お支払対応（スクショ寄せ） */}
      <Section title="お支払対応">
        <CheckboxRow
          label="現金"
          checked={form.payment_cash}
          onChange={(v) => update('payment_cash', v)}
        />

        <div className="border-t pt-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-28 font-medium">クレジットカード</div>
            <div className="flex-1 bg-gray-100 rounded px-3 py-2">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.payment_card}
                  onChange={(e) => {
                    const next = e.target.checked
                    update('payment_card', next)
                    if (!next) update('card_brands', [])
                  }}
                />
                <span className="font-medium">利用可能</span>
              </label>
            </div>
          </div>

          {form.payment_card && (
            <>
              <div className="flex items-center gap-3">
                <div className="w-28 text-sm text-gray-700">ブランド</div>
                <div className="grid grid-cols-2 gap-2 flex-1">
                  {CARD_BRANDS.map((b) => (
                    <label key={b} className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={form.card_brands.includes(b)}
                        onChange={() => update('card_brands', toggleInArray(form.card_brands, b))}
                      />
                      <span>{b}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <div className="w-28 text-sm text-gray-700">決済手数料</div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={form.card_fee_percent}
                    onChange={(e) => update('card_fee_percent', Number(e.target.value))}
                    className="w-24 border px-3 py-2 rounded"
                  />
                  <span>%</span>
                </div>
              </div>
              <div className="text-xs text-gray-500 pl-28">※3文字以内</div>
            </>
          )}
        </div>

        <div className="border-t pt-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-28 font-medium">QRコード決済</div>
            <div className="flex-1 bg-gray-100 rounded px-3 py-2">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.payment_qr}
                  onChange={(e) => {
                    const next = e.target.checked
                    update('payment_qr', next)
                    if (!next) update('qr_brands', [])
                  }}
                />
                <span className="font-medium">利用可能</span>
              </label>
            </div>
          </div>

          {form.payment_qr && (
            <div className="flex items-center gap-3">
              <div className="w-28 text-sm text-gray-700">サービス</div>
              <div className="grid grid-cols-2 gap-2 flex-1">
                {QR_BRANDS.map((b) => (
                  <label key={b} className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.qr_brands.includes(b)}
                      onChange={() => update('qr_brands', toggleInArray(form.qr_brands, b))}
                    />
                    <span>{b}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      </Section>

      {/* SNS */}
      <Section title="SNS・紹介ページ">
        <Input label="X（旧Twitter）" value={form.sns_x} onChange={(v) => update('sns_x', v)} />
        <Input label="Instagram" value={form.sns_instagram} onChange={(v) => update('sns_instagram', v)} />
        <Input label="LINE ID" value={form.sns_line_id} onChange={(v) => update('sns_line_id', v)} />
        <Input label="Bluesky" value={form.sns_bluesky} onChange={(v) => update('sns_bluesky', v)} />
        <Input label="Facebook" value={form.sns_facebook} onChange={(v) => update('sns_facebook', v)} />
      </Section>

      {/* 保存 */}
      <div className="pt-6 border-t">
        <button
          onClick={() => void save()}
          className="px-6 py-2 bg-blue-600 text-white rounded"
        >
          保存する
        </button>
      </div>
    </div>
  )
}

/* ===============================
   UI parts
================================= */

function StickyToast({ toast }: { toast: Toast }) {
  if (toast.kind === 'none') return null

  const base = 'sticky top-0 z-50 w-full rounded px-4 py-3 text-sm border'
  if (toast.kind === 'saving') {
    return <div className={`${base} bg-blue-50 border-blue-200`}>保存中…</div>
  }
  if (toast.kind === 'success') {
    return <div className={`${base} bg-green-50 border-green-200`}>{toast.message}</div>
  }
  return <div className={`${base} bg-red-50 border-red-200`}>{toast.message}</div>
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Input({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string
  value: string | number | null
  onChange: (v: string) => void
  type?: string
}) {
  return (
    <div>
      <div className="text-sm mb-1">{label}</div>
      <input
        type={type}
        className="w-full border px-3 py-2 rounded"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

function LimitedInput({
  label,
  value,
  onChange,
  max,
}: {
  label: string
  value: string | null
  onChange: (v: string) => void
  max: number
}) {
  const current = (value ?? '').length
  return (
    <div>
      <div className="text-sm mb-1">{label}</div>
      <input
        className="w-full border px-3 py-2 rounded"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
      />
      <div className="text-xs text-gray-500 flex justify-between mt-1">
        <span>※{max}文字以内</span>
        <span>{current}/{max}</span>
      </div>
    </div>
  )
}

function Textarea({
  label,
  value,
  onChange,
  max,
}: {
  label: string
  value: string | null
  onChange: (v: string) => void
  max: number
}) {
  const current = (value ?? '').length
  return (
    <div>
      <div className="text-sm mb-1">{label}</div>
      <textarea
        className="w-full border px-3 py-2 rounded h-32"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value.slice(0, max))}
      />
      <div className="text-xs text-gray-500 flex justify-between mt-1">
        <span>※{max}文字以内</span>
        <span>{current}/{max}</span>
      </div>
    </div>
  )
}

function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string | null
  options: readonly string[]
  onChange: (v: string) => void
}) {
  return (
    <div>
      <div className="text-sm mb-1">{label}</div>
      <select
        className="w-full border px-3 py-2 rounded"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">選択してください</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  )
}

function ButtonGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly string[]
  value: string | null
  onChange: (v: string) => void
}) {
  return (
    <div>
      <div className="text-sm mb-2">{label}</div>
      <div className="flex gap-2">
        {options.map((opt) => {
          const active = value === opt
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              className={`px-4 py-2 rounded border ${
                active ? 'bg-blue-600 text-white border-blue-600' : 'bg-white'
              }`}
            >
              {opt}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function CheckboxRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  )
}

function TimeRange({
  label,
  from,
  to,
  onChange,
}: {
  label: string
  from: string | null
  to: string | null
  onChange: (from: string | null, to: string | null) => void
}) {
  return (
    <div>
      <div className="text-sm mb-2">{label}</div>
      <div className="flex items-center gap-3">
        <select
          className="border px-3 py-2 rounded"
          value={from ?? ''}
          onChange={(e) => onChange(e.target.value || null, to)}
        >
          <option value="">開始</option>
          {TIME_OPTIONS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <span>〜</span>
        <select
          className="border px-3 py-2 rounded"
          value={to ?? ''}
          onChange={(e) => onChange(from, e.target.value || null)}
        >
          <option value="">終了</option>
          {TIME_OPTIONS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}

function ThumbBox({ url, emptyLabel }: { url: string | null; emptyLabel: string }) {
  return (
    <div className="w-24 h-24 border rounded bg-gray-100 flex items-center justify-center overflow-hidden">
      {url ? <img src={url} className="w-full h-full object-cover" /> : <span className="text-xs text-gray-400">{emptyLabel}</span>}
    </div>
  )
}

function EmptyCard() {
  return (
    <div className="w-full aspect-[4/3] border rounded bg-gray-50 flex items-center justify-center">
      <span className="text-xs text-gray-400">Empty</span>
    </div>
  )
}

function CoverSortableCard({
  id,
  smUrl,
  onRemove,
}: {
  id: string
  smUrl: string
  onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} className="relative border rounded overflow-hidden bg-gray-100">
      <button
        type="button"
        onClick={onRemove}
        className="absolute top-1 right-1 z-10 bg-black/70 text-white text-xs px-2 py-1 rounded"
      >
        ×
      </button>

      <div
        className="w-full aspect-[4/3] cursor-grab active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <img src={smUrl} className="w-full h-full object-cover" />
      </div>
    </div>
  )
}
