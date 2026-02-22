import { createClient } from '@/lib/supabase/server'

export async function getAdminShopId(): Promise<string> {
  const supabase = createClient()

  // ① ログインユーザー
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    throw new Error('UNAUTHORIZED')
  }

  // ② 管理者が所属する shop を取得（中間テーブル想定）
  const { data: shopUser } = await supabase
    .from('shop_users')
    .select('shop_id')
    .eq('user_id', user.id)
    .eq('role', 'admin')
    .maybeSingle()

  if (shopUser?.shop_id) {
    return shopUser.shop_id
  }

  // ③ fallback（開発中のみ）
  const { data: anyShop } = await supabase
    .from('shops')
    .select('id')
    .limit(1)
    .maybeSingle()

  if (!anyShop?.id) {
    throw new Error('SHOP_NOT_FOUND')
  }

  return anyShop.id
}
