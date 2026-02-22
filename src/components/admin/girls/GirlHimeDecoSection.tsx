'use client'

import { QRCodeCanvas } from 'qrcode.react'
import { useGirlHimeDeco } from '@/hooks/admin/girls/useGirlHimeDeco'

type Props = {
  girlId: string
}

export function GirlHimeDecoSection({ girlId }: Props) {
  const { data, loading, error, enable, disable } =
    useGirlHimeDeco(girlId)

  if (loading) {
    return <p className="text-sm text-gray-500">読み込み中…</p>
  }

  if (error) {
    return (
      <p className="text-sm text-red-500">
        姫デコ情報の取得に失敗しました
      </p>
    )
  }

  if (!data) return null

  return (
    <section className="mt-6 rounded border p-4">
      <h3 className="mb-2 font-bold">姫デコ（キャスト専用）</h3>

      {/* 状態 + 操作 */}
      <div className="mb-4 flex items-center gap-3">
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
            onClick={disable}
            className="rounded bg-gray-200 px-3 py-1 text-sm"
          >
            無効にする
          </button>
        ) : (
          <button
            onClick={enable}
            className="rounded bg-blue-600 px-3 py-1 text-sm text-white"
          >
            有効にする
          </button>
        )}
      </div>

      {/* URL & QR */}
      {data.enabled && data.url && (
        <div className="flex flex-col gap-4">
          <div className="break-all text-sm text-gray-700">
            URL：
            <a
              href={data.url}
              target="_blank"
              rel="noreferrer"
              className="ml-1 text-blue-600 underline"
            >
              {data.url}
            </a>
          </div>

          <div className="flex items-center gap-4">
            <QRCodeCanvas value={data.url} size={140} />

            <p className="text-xs text-gray-500">
              ※ キャストがこのQRを読み取ると<br />
              専用の姫デコ画面にログインできます
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
