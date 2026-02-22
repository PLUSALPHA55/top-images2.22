// src/lib/public/resolvePublicShopId.ts
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

type ResolveResult =
  | { ok: true; shopId: string }
  | { ok: false }

/**
 * 公開ページ用 shop_id 実在チェック（完成・凍結）
 *
 * - UUID形式チェックは行わない
 * - 正否判定は Postgres(uuid型) に完全委任
 * - anon + RLS + policy 前提
 */
export async function resolvePublicShopId(
  shopId?: string
): Promise<ResolveResult> {
  if (!shopId) {
    return { ok: false }
  }

  const cookieStore = cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
      },
    }
  )

  const { data, error } = await supabase
    .from('shops')
    .select('id')
    .eq('id', shopId)
    .limit(1)
    .maybeSingle()

  if (error || !data) {
    return { ok: false }
  }

  return { ok: true, shopId: data.id }
}
