import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import StoreClient from './StoreClient'

export default async function StorePage() {
  const supabase = createClient()

  /* ===============================
     認証確認
  ================================ */
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect('/login')
  }

  /* ===============================
     オーナーの店舗取得
  ================================ */
  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id')
    .eq('owner_id', user.id)
    .single()

  if (shopError || !shop) {
    redirect('/admin')
  }

  /* ===============================
     店舗プロフィール取得
  ================================ */
  const { data: profile, error: profileError } = await supabase
    .from('shop_profiles')
    .select('*')
    .eq('shop_id', shop.id)
    .maybeSingle()

  if (profileError) {
    console.error('[STORE_PAGE_PROFILE_FETCH_ERROR]', profileError)
  }

  return (
    <StoreClient
      shopId={shop.id}
      initialData={profile ?? null}
    />
  )
}
