'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ReactNode } from 'react'

const TABS = [
  {
    label: '機能設定',
    href: '/admin/settings/system',
  },
  {
    label: '予約設定',
    href: '/admin/settings/reservation',
  },
  {
    label: '外部媒体連携',
    href: '/admin/settings/external-media',
  },
]

export default function SettingsLayout({
  children,
}: {
  children: ReactNode
}) {
  const pathname = usePathname()

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-bold mb-6">システム設定</h1>

      {/* タブ固定 */}
      <div className="border-b mb-8">
        <nav className="flex gap-6">
          {TABS.map((tab) => {
            const isActive = pathname.startsWith(tab.href)

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={[
                  'pb-3 text-sm font-medium transition',
                  isActive
                    ? 'border-b-2 border-blue-600 text-blue-600'
                    : 'text-gray-500 hover:text-gray-800',
                ].join(' ')}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>
      </div>

      {/* 中身 */}
      {children}
    </div>
  )
}
