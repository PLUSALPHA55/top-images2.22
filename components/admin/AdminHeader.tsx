'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'

const PAGE_TITLES: Record<string, string> = {
  '/admin': 'ダッシュボード',
  '/admin/reservations': '予約一覧',
  '/admin/chat': 'チャット',
  '/admin/instant-hime': '即ヒメ',
  '/admin/girls': 'キャスト管理',
  '/admin/customers': '顧客管理',
  '/admin/courses': 'コース管理',
}

export default function AdminHeader() {
  const pathname = usePathname()

  const pageTitle =
    PAGE_TITLES[pathname] ??
    Object.entries(PAGE_TITLES).find(([path]) =>
      pathname.startsWith(path)
    )?.[1] ??
    '管理画面'

  return (
    <header className="h-14 border-b bg-white px-6 flex items-center justify-between">
      {/* ===== Left ===== */}
      <div className="flex items-center gap-4">
        <span className="text-sm font-semibold tracking-wide text-neutral-800">
          NATURAL ADMIN
        </span>

        <span className="text-neutral-300">/</span>

        <h1 className="text-sm font-medium text-neutral-600">
          {pageTitle}
        </h1>
      </div>

      {/* ===== Right ===== */}
      <div className="flex items-center gap-4">
        {/* Shop name */}
        <span className="text-sm text-neutral-500">
          店舗：NATURAL
        </span>

        {/* Divider */}
        <span className="h-4 w-px bg-neutral-300" />

        {/* Logout */}
        <Link
          href="/admin/login"
          className="text-sm text-neutral-500 hover:text-neutral-800 transition"
        >
          ログアウト
        </Link>
      </div>
    </header>
  )
}
