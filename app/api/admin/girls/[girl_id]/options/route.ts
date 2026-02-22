import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAdminShopId } from '@/lib/admin/getShopId'

/* ===============================
   GET
================================ */
export async function GET(
  _: Request,
  { params }: { params: { girl_id: string } }
) {
  const supabase = createClient()

  let shop_id: string
  try {
    shop_id = await getAdminShopId()
  } catch {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  const { data, error } = await supabase
    .from('girl_options')
    .select('option_id')
    .eq('shop_id', shop_id)
    .eq('girl_id', params.girl_id)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data ?? [])
}

/* ===============================
   POST
================================ */
export async function POST(
  req: Request,
  { params }: { params: { girl_id: string } }
) {
  const supabase = createClient()

  let shop_id: string
  try {
    shop_id = await getAdminShopId()
  } catch {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  const body = await req.json()
  const { option_ids } = body as { option_ids: string[] }

  /* 全削除 */
  const { error: deleteError } = await supabase
    .from('girl_options')
    .delete()
    .eq('shop_id', shop_id)
    .eq('girl_id', params.girl_id)

  if (deleteError) {
    return NextResponse.json(
      { error: deleteError.message },
      { status: 500 }
    )
  }

  /* 再insert */
  if (Array.isArray(option_ids) && option_ids.length > 0) {
    const inserts = option_ids.map((id) => ({
      shop_id,
      girl_id: params.girl_id,
      option_id: id,
    }))

    const { error } = await supabase
      .from('girl_options')
      .insert(inserts)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
  }

  return NextResponse.json({ ok: true })
}