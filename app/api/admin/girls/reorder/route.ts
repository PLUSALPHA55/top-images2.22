// app/api/admin/girls/reorder/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type ReorderItem = {
  girl_id: string
  sort_order: number
}

type Body = {
  items: ReorderItem[]
}

export async function POST(req: Request) {
  const supabase = createClient()

  /* =========================
     ① 認証
     ========================= */
  const { data: auth, error: authError } = await supabase.auth.getUser()
  if (authError || !auth?.user) {
    return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 })
  }

  /* =========================
     ② body
     ========================= */
  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 })
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return NextResponse.json({ ok: false, error: 'invalid_args' }, { status: 400 })
  }

  /* =========================
     ③ admin → shop_id
     ========================= */
  const { data: adminRow, error: adminError } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', auth.user.id)
    .maybeSingle()

  if (adminError || !adminRow?.shop_id) {
    return NextResponse.json({ ok: false, error: 'admin_not_found' }, { status: 403 })
  }

  const shopId = adminRow.shop_id

  /* =========================
     ④ トランザクション相当で一括更新
     ========================= */
  for (const item of body.items) {
    if (!item.girl_id || typeof item.sort_order !== 'number') {
      return NextResponse.json({ ok: false, error: 'invalid_items' }, { status: 400 })
    }

    const { error } = await supabase
      .from('girls')
      .update({ sort_order: item.sort_order })
      .eq('id', item.girl_id)
      .eq('shop_id', shopId)
      .is('deleted_at', null)

    if (error) {
      return NextResponse.json(
        { ok: false, error: 'update_failed', detail: error.message },
        { status: 400 }
      )
    }
  }

  return NextResponse.json({ ok: true })
}
