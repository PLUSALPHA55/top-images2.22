import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(
  _req: Request,
  { params }: { params: { girl_id: string } }
) {
  const supabase = createClient()

  const girlId = params.girl_id
  if (!girlId) {
    return NextResponse.json(
      { error: 'girl_id_required' },
      { status: 400 }
    )
  }

  // 認証チェック
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json(
      { error: 'unauthorized' },
      { status: 401 }
    )
  }

  // 管理者チェック
  const { data: admin } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', user.id)
    .single()

  if (!admin) {
    return NextResponse.json(
      { error: 'admin_not_found' },
      { status: 404 }
    )
  }

  // 無効化（token は消さない）
  const { error } = await supabase
    .from('girls')
    .update({
      hime_deco_enabled: false,
    })
    .eq('id', girlId)
    .eq('shop_id', admin.shop_id)

  if (error) {
    return NextResponse.json(
      { error: 'failed_to_disable' },
      { status: 500 }
    )
  }

  return NextResponse.json({
    enabled: false,
  })
}
