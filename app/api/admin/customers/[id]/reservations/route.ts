import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'

type Params = {
  id: string
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<Params> }
) {
  const { id: customerId } = await params

  // ✅ Next.js 15 正解：ここで cookies() を直接使う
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

  // auth 確認
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  // shopId（fallback 版・安全）
  const { data: shop } = await supabase
    .from('shops')
    .select('id')
    .limit(1)
    .maybeSingle()

  if (!shop?.id) {
    return NextResponse.json({ error: 'SHOP_NOT_FOUND' }, { status: 404 })
  }

  // ✅ RPC 正解呼び出し
  const { data, error } = await supabase.rpc(
    'admin_customer_reservations',
    {
      p_customer_id: customerId,
      p_shop_id: shop.id,
    }
  )

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    )
  }

  return NextResponse.json({ items: data ?? [] })
}
