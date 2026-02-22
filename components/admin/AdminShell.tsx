'use client'

import AdminSidebar from './AdminSidebar'

export default function AdminShell({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen bg-gray-50">
      {/* サイドバー */}
      <AdminSidebar />

      {/* メイン */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {children}
      </main>
    </div>
  )
}
