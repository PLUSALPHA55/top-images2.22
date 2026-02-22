'use client'

type Props = {
  shopId: string
}

export default function CustomersClient({ shopId }: Props) {
  return (
    <div className="p-6">
      <h1 className="text-lg font-semibold">顧客管理（v2）</h1>

      <div className="mt-4 text-sm text-gray-500">
        shop_id: {shopId}
      </div>
    </div>
  )
}
