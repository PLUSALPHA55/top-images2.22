import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Params = {
  params: {
    girl_id: string
  }
}

export async function GET(
  _req: Request,
  { params }: Params
) {
  const supabase = createClient()
  const { girl_id } = params

  // 管理者認証
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  // 管理者の店舗取得
  const { data: admin } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', user.id)
    .single()

  if (!admin) {
    return NextResponse.json({ error: 'admin_not_found' }, { status: 404 })
  }

  // girl 取得
  const { data: girl, error } = await supabase
    .from('girls')
    .select('hime_deco_enabled, hime_deco_token')
    .eq('id', girl_id)
    .eq('shop_id', admin.shop_id)
    .single()

  if (error || !girl) {
    return NextResponse.json({ error: 'girl_not_found' }, { status: 404 })
  }

  const enabled = Boolean(girl.hime_deco_enabled)

  return NextResponse.json({
    enabled,
    url: enabled && girl.hime_deco_token
      ? `${process.env.NEXT_PUBLIC_APP_URL}/hime-deco/${girl.hime_deco_token}`
      : null,
  })
}
