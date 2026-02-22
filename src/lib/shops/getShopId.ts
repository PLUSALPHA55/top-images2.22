// src/lib/shops/getShopId.ts
import { headers } from 'next/headers'

export function getShopId(): string {
  const shopId = headers().get('x-shop-id')

  if (!shopId) {
    throw new Error('x-shop-id header is missing')
  }

  return shopId
}
