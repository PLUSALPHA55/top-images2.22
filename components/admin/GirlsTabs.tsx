'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Tab = { label: string; href: string }

const tabs: Tab[] = [
  { label: '女性一覧', href: '/admin/girls' },
  { label: '新規登録', href: '/admin/girls/new' },
  { label: '並び替え', href: '/admin/girls/sort' },
]

export default function GirlsTabs() {
  const pathname = usePathname()

  const active = (href: string) =>
    pathname === href || (href === '/admin/girls' && pathname === '/admin/girls')

  return (
    <div className="mb-5">
      <div className="flex items-center gap-2 border-b">
        {tabs.map((t) => {
          const on = active(t.href)
          return (
            <Link
              key={t.href}
              href={t.href}
              className={[
                'relative -mb-px px-3 py-2 text-sm font-medium transition',
                on
                  ? 'border-b-2 border-neutral-900 text-neutral-900'
                  : 'text-neutral-500 hover:text-neutral-800',
              ].join(' ')}
            >
              {t.label}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
