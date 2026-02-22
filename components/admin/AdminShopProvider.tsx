'use client'

import { createContext, useContext } from 'react'

type AdminShopContextValue = {
  shopId: string
}

const AdminShopContext = createContext<AdminShopContextValue | null>(null)

export function AdminShopProvider({
  shopId,
  children,
}: {
  shopId: string
  children: React.ReactNode
}) {
  return (
    <AdminShopContext.Provider value={{ shopId }}>
      {children}
    </AdminShopContext.Provider>
  )
}

export function useAdminShop() {
  const ctx = useContext(AdminShopContext)
  if (!ctx) {
    throw new Error('useAdminShop must be used within AdminShopProvider')
  }
  return ctx
}
