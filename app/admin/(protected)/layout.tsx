import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createServerClient } from '@supabase/ssr'
import { ReactNode } from 'react'
import { AdminShopProvider } from '@/components/admin/AdminShopProvider'
import AdminSidebar from '@/components/admin/AdminSidebar'

export default async function ProtectedLayout({
  children,
}: {
  children: ReactNode
}) {
  const cookieStore = await cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore
            .getAll()
            .find((c) => c.name === name)?.value
        },
      },
    }
  )

  // 認証チェック
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/admin/login')
  }

  // 🔥 ここが重要：shopId取得
  const { data: shop, error } = await supabase
    .from('shops')
    .select('id')
    .eq('owner_id', user.id)
    .single()

  if (error || !shop) {
    redirect('/admin/login')
  }

  return (
    <AdminShopProvider shopId={shop.id}>
      <div className="flex h-screen bg-white overflow-hidden">
        {/* 左カラム（固定） */}
        <AdminSidebar />

        {/* 右コンテンツだけスクロール */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </AdminShopProvider>
  )
}
