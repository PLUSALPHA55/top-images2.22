import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { randomUUID } from 'crypto'

export async function POST(
  _req: Request,
  { params }: { params: { girl_id: string } }
) {
  const supabase = createClient()
  const girlId = params.girl_id

  // ① 認証ユーザー
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  // ② 管理者チェック
  const { data: admin } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', user.id)
    .single()

  if (!admin) {
    return NextResponse.json({ error: 'admin_not_found' }, { status: 404 })
  }

  // ③ キャスト取得（既存 token 確認）
  const { data: girl } = await supabase
    .from('girls')
    .select('hime_deco_token')
    .eq('id', girlId)
    .eq('shop_id', admin.shop_id)
    .single()

  if (!girl) {
    return NextResponse.json({ error: 'girl_not_found' }, { status: 404 })
  }

  // ④ token は初回のみ生成
  const token = girl.hime_deco_token ?? randomUUID()

  // ⑤ 有効化
  const { error: updateError } = await supabase
    .from('girls')
    .update({
      hime_deco_enabled: true,
      hime_deco_token: token,
    })
    .eq('id', girlId)
    .eq('shop_id', admin.shop_id)

  if (updateError) {
    return NextResponse.json({ error: 'failed_to_enable' }, { status: 500 })
  }

  return NextResponse.json({
    enabled: true,
    token,
  })
}
