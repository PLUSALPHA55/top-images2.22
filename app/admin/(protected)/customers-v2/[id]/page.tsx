import { getAdminShopId } from '@/lib/admin/getShopId'
import CustomerDetailClient from './CustomerDetailClient'

type PageProps = {
  params: Promise<{ id: string }>
}

export default async function AdminCustomerDetailV2Page({ params }: PageProps) {
  const { id } = await params
  const shopId = await getAdminShopId()

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-xl font-bold">顧客管理（v2）</h1>
      <div className="text-xs text-gray-500">shop_id: {shopId}</div>

      <CustomerDetailClient
        customerId={id}
        shopId={shopId}
      />
    </div>
  )
}
