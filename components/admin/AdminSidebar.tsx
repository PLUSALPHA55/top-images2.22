'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  Store,
  Zap,
  Users,
  CalendarDays,
  MessageCircle,
  User,
  Calendar,
  BookOpen,
  Layers,
  Settings,
} from 'lucide-react'

import ChatUnreadBadge from './ChatUnreadBadge'

type NavItem = {
  key: string
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
}

/**
 * =========================
 * Core Navigation（凍結・順番固定）
 * =========================
 * 1. ダッシュボード
 * 2. 店舗情報
 * 3. 今すぐ案内
 * 4. 顧客
 * 5. 予約
 * 6. チャット
 * 7. キャスト
 * 8. シフト
 * 9. 日記
 * 10. コース
 * 11. システム設定
 */
const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'ダッシュボード', href: '/admin', icon: LayoutDashboard },
  { key: 'store', label: '店舗情報', href: '/admin/store', icon: Store },
  { key: 'instant', label: '今すぐ案内', href: '/admin/instant', icon: Zap },
  { key: 'customers', label: '顧客', href: '/admin/customers', icon: Users },
  { key: 'reservations', label: '予約', href: '/admin/reservations', icon: CalendarDays },
  { key: 'chat', label: 'チャット', href: '/admin/chat', icon: MessageCircle },
  { key: 'girls', label: 'キャスト', href: '/admin/girls', icon: User },
  { key: 'shifts', label: 'シフト', href: '/admin/shifts/week', icon: Calendar },
  { key: 'diary', label: '日記', href: '/admin/diary', icon: BookOpen },
  { key: 'courses', label: 'コース', href: '/admin/courses-options', icon: Layers },
  { key: 'settings', label: 'システム設定', href: '/admin/settings', icon: Settings },
]

export default function AdminSidebar() {
  const pathname = usePathname()

  return (
    <aside className="w-[240px] border-r border-gray-200 bg-white">
      {/* ロゴ */}
      <div className="h-14 flex items-center px-6 border-b text-base font-semibold">
        NATURAL ADMIN
      </div>

      {/* ナビ */}
      <nav className="px-2 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          /**
           * Active 判定（既存ロジック維持）
           * - 完全一致
           * - 下位パスも含める（/admin/reservations/xxx）
           */
          const isActive =
  item.href === '/admin'
    ? pathname === '/admin'
    : pathname === item.href ||
      pathname.startsWith(item.href + '/')


          const Icon = item.icon

          return (
            <Link
              key={item.key}
              href={item.href}
              className={[
                'flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors',
                isActive
                  ? 'bg-gray-100 text-black font-medium'
                  : 'text-gray-700 hover:bg-gray-100 hover:text-black',
              ].join(' ')}
            >
              {/* 左側：アイコン＋ラベル */}
              <span className="flex items-center gap-3">
                <Icon
                  className={[
                    'h-4 w-4 shrink-0',
                    isActive ? 'text-black' : 'text-gray-500',
                  ].join(' ')}
                />
                <span>{item.label}</span>
              </span>

              {/* 右側：チャット未読バッジ（既存ロジック維持） */}
              {item.key === 'chat' && <ChatUnreadBadge />}
            </Link>
          )
        })}
      </nav>

      {/* 将来：拡張機能セクション（2階層）はここに追加（今は空） */}
    </aside>
  )
}
