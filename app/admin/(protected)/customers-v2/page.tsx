import CustomersClient from './CustomersClient'
import { getAdminShopId } from '@/lib/admin/getShopId'

export default async function CustomersPageV2() {
  const shopId = await getAdminShopId()

  return <CustomersClient shopId={shopId} />
}
