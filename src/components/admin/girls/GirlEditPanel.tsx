'use client'

import { QRCodeCanvas } from 'qrcode.react'
import type { AdminGirl } from '@/types/admin/girls'
import { useGirlHimeDeco } from '@/hooks/admin/girls/useGirlHimeDeco'

type Props = {
  girl: AdminGirl
  onClose: () => void
}
// GirlEditPanel.tsx 冒頭
console.log('GirlEditPanel mounted')

export default function GirlEditPanel({ girl, onClose }: Props) {
  const {
    data,
    loading,
    error,
    enable,
    disable,
  } = useGirlHimeDeco(girl.id)

  return (
    <div className="space-y-6 rounded border bg-white p-4">
      {/* =====================
          ヘッダー
      ===================== */}
      <h2 className="text-lg font-bold">
        {girl.name} の編集
      </h2>

      {/* =====================
          姫デコ セクション
      ===================== */}
      <div className="space-y-3 border-t pt-4">
        <div className="font-semibold">
          姫デコ（キャスト用）
        </div>

        {loading && (
          <div className="text-sm text-neutral-500">
            読み込み中…
          </div>
        )}

        {error && (
          <div className="text-sm text-red-600">
            読み込みに失敗しました
          </div>
        )}

        {!loading && !error && data && (
          <>
            {/* 状態 + 操作 */}
            <div className="flex items-center gap-3">
              <span className="text-sm">
                状態：
                {data.enabled ? (
                  <span className="ml-1 font-semibold text-green-600">
                    有効
                  </span>
                ) : (
                  <span className="ml-1 font-semibold text-gray-500">
                    無効
                  </span>
                )}
              </span>

              {data.enabled ? (
                <button
                  type="button"
                  onClick={disable}
                  className="rounded border px-3 py-1 text-sm"
                >
                  無効にする
                </button>
              ) : (
                <button
                  type="button"
                  onClick={enable}
                  className="rounded border px-3 py-1 text-sm"
                >
                  有効にする
                </button>
              )}
            </div>

            {/* URL / QR */}
            {data.enabled && data.url && (
              <div className="space-y-2 pt-2">
                <div className="text-xs text-neutral-500">
                  キャスト専用URL
                </div>

                <input
                  readOnly
                  value={data.url}
                  className="w-full rounded border px-2 py-1 text-xs"
                />

                <div className="pt-2">
                  <QRCodeCanvas
                    value={data.url}
                    size={128}
                  />
                </div>

                <div className="text-xs text-neutral-500">
                  このURLまたはQRをキャストに渡すと、
                  キャスト専用の姫デコにログインできます。
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* =====================
          下部操作
      ===================== */}
      <div className="flex gap-3 pt-4">
        <button
          type="button"
          onClick={onClose}
          className="rounded border px-4 py-2"
        >
          戻る
        </button>

        <button
          type="button"
          onClick={onClose}
          className="rounded bg-black px-4 py-2 text-white"
        >
          保存
        </button>
      </div>
    </div>
  )
}
