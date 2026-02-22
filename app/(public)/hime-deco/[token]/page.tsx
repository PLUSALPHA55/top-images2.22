// app/(public)/hime-deco/[token]/page.tsx
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

type Props = {
  params: Promise<{
    token: string
  }>
}

export const dynamic = 'force-dynamic'

export default async function HimeDecoPage({ params }: Props) {
  // Next.js App Router 仕様：params は Promise
  const { token } = await params

  const supabase = createClient()

  const { data: girl, error } = await supabase
    .from('girls')
    .select('id, name, hime_deco_enabled')
    .eq('hime_deco_token', token)
    .single()

  // DBエラー or 該当なし → 404
  if (error || !girl) {
    notFound()
  }

  const isEnabled = girl.hime_deco_enabled === true

  return (
    <main className="min-h-screen bg-neutral-50 flex items-center justify-center">
      <div className="w-full max-w-sm bg-white rounded-lg shadow p-6 space-y-6">

        {/* ===== ヘッダー ===== */}
        <div className="space-y-1 text-center">
          <h1 className="text-lg font-bold">
            {girl.name} さん専用
          </h1>
          <p className="text-sm text-neutral-600">
            姫デコ（キャスト専用ページ）
          </p>

          {!isEnabled && (
            <p className="text-xs text-red-500 mt-2">
              ※ 現在この姫デコ機能は無効です
            </p>
          )}
        </div>

        {/* ===== LINEでお知らせ（UIのみ） ===== */}
        <div className="space-y-2">
          <button
            type="button"
            disabled={!isEnabled}
            className={`
              w-full rounded-lg py-3 text-sm font-semibold
              ${
                isEnabled
                  ? 'bg-green-500 text-white opacity-60 cursor-not-allowed'
                  : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              }
            `}
          >
            LINEでお知らせ（準備中）
          </button>
          <p className="text-xs text-neutral-500 text-center">
            ※ LINE連携は後日対応予定です
          </p>
        </div>

        {/* ===== 写メ日記（UIのみ） ===== */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-neutral-700">
            📸 写メ日記
          </h2>

          <button
            type="button"
            disabled={!isEnabled}
            className="
              w-full rounded border border-dashed py-3 text-sm
              text-neutral-400 cursor-not-allowed
            "
          >
            ＋ 写メ日記を投稿（準備中）
          </button>

          <div className="space-y-2">
            <div className="rounded border p-3 text-sm text-neutral-400">
              ・まだ投稿はありません
            </div>
            <div className="rounded border p-3 text-sm text-neutral-400">
              ・投稿するとここに表示されます
            </div>
          </div>

          <p className="text-xs text-neutral-500">
            ※ 写メ日記機能は順次開放されます
          </p>
        </div>

        {/* ===== 今後追加予定 ===== */}
        <div className="rounded border p-3 text-sm text-neutral-600">
          ・女性専用公式LINE登録<br />
          ・シフト依頼<br />
          ・お客さん管理カレンダー
        </div>

      </div>
    </main>
  )
}
