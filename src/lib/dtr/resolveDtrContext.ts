// src/lib/dtr/resolveDtrContext.ts
import { cookies, headers } from 'next/headers'

export type DtrContext = {
  weather: 'rain' | 'typhoon' | null
  area: 'downtown' | 'suburb' | null
  user: 'first' | 'repeat'
}

export async function resolveDtrContext(
  shopId: string
): Promise<DtrContext> {
  const cookieStore = cookies()

  // user 判定
  const visited = cookieStore.get(`visited_shop_${shopId}`)
  const user = visited ? 'repeat' : 'first'

  // weather（仮：将来API差し替え）
  const weather: DtrContext['weather'] = 'rain'

  // area（IP or host から将来拡張）
  const area: DtrContext['area'] = 'downtown'

  return { weather, area, user }
}
