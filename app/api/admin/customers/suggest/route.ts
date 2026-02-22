import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/*
  GET /api/admin/customers/suggest?shop_id=xxx&q=0901

  仕様：
  - owner_idからshopを検証（他店舗アクセス禁止）
  - phone 部分一致（ILIKE）
  - 3文字未満は検索しない
  - 最大10件
  - index効く構造（shop_id + phone）
*/

export async function GET(req: Request) {
  const supabase = createClient()

  try {
    /* ===============================
       1️⃣ 認証
    =============================== */
    const { data: auth, error: authError } = await supabase.auth.getUser()

    if (authError || !auth?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
    }

    /* ===============================
       2️⃣ クエリ取得
    =============================== */
    const { searchParams } = new URL(req.url)
    const shopId = searchParams.get('shop_id')
    const q = (searchParams.get('q') ?? '').trim()

    if (!shopId || !q || q.length < 3) {
      return NextResponse.json({ customers: [] })
    }

    /* ===============================
       3️⃣ owner_id で店舗検証
    =============================== */
    const { data: shop, error: shopError } = await supabase
      .from('shops')
      .select('id')
      .eq('id', shopId)
      .eq('owner_id', auth.user.id)
      .single()

    if (shopError || !shop) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 })
    }

    /* ===============================
       4️⃣ 電話番号部分一致検索
       1000店舗仕様：shop_id 先頭固定
    =============================== */

    // 数字だけに軽く整形（UI側と整合）
    const normalized = q.replace(/[^\d+]/g, '')

    const { data: customers, error } = await supabase
      .from('customers')
      .select('id, name, phone')
      .eq('shop_id', shopId)
      .ilike('phone', `%${normalized}%`)
      .order('updated_at', { ascending: false })
      .limit(10)

    if (error) {
      console.error('[CUSTOMER_SUGGEST_ERROR]', error)
      return NextResponse.json({ error: 'SEARCH_FAILED' }, { status: 500 })
    }

    return NextResponse.json({
      customers: customers ?? []
    })

  } catch (err: any) {
    console.error('[CUSTOMER_SUGGEST_SYSTEM_ERROR]', err)
    return NextResponse.json({ error: 'SERVER_ERROR' }, { status: 500 })
  }
}
