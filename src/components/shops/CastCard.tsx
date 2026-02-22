'use client'

import { cn } from '@/lib/utils'

export interface CastCardProps {
  girlId: string
  name: string
  imageUrl: string | null
  shiftStart: string
  shiftEnd: string
  status: 'instant' | 'next' | 'closed'
  nextAt: string | null
}

export function CastCard({
  name,
  imageUrl,
  shiftStart,
  shiftEnd,
  status,
  nextAt
}: CastCardProps) {

  return (
    <div
      className={cn(
        "relative shrink-0 group active:opacity-80 transition-all",
        status === 'closed' && "opacity-60 grayscale shadow-none"
      )}
    >
      {/* 🔥 w-full 削除 */}
      <div className="relative aspect-[3/4] overflow-hidden rounded-sm bg-gray-100 shadow-sm">

        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-[10px] text-gray-400">
            No Img
          </div>
        )}

        {/* ステータス */}
        <div className="absolute top-1 right-1 z-10">
          {status === 'instant' && (
            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-red-600 text-white rounded-full shadow-sm animate-pulse">
              今すぐ
            </span>
          )}
          {status === 'next' && (
            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-blue-600 text-white rounded-full shadow-sm">
              次回 {nextAt}〜
            </span>
          )}
          {status === 'closed' && (
            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-gray-500 text-white rounded-full shadow-sm">
              受付終了
            </span>
          )}
        </div>

        {/* 下帯 */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 pt-4 text-white">
          <div className="text-[10px] font-bold truncate leading-tight">
            {name}
          </div>
          <div className="text-[9px] opacity-95 mt-0.5 truncate">
            🕒 {shiftStart}〜{shiftEnd}
          </div>
        </div>
      </div>
    </div>
  )
}
