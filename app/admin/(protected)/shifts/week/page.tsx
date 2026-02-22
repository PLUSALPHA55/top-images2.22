// app/admin/(protected)/shifts/week/page.tsx
import { getAdminShopId } from '@/lib/admin/getShopId'
import WeekShiftClient from './WeekShiftClient'

export default async function AdminWeekShiftsPage() {
  const shopId = await getAdminShopId()

  return (
    <div className="p-4">
      <h1 className="text-xl font-bold mb-3">シフト</h1>
      <div className="text-xs text-gray-500 mb-4">shop_id: {shopId}</div>

      {/* ★ 必須 */}
      <WeekShiftClient shopId={shopId} />
    </div>
  )
}