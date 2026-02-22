import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   Route Context（正解）
   ========================= */
type Ctx = {
  params: { ng_id: string }
}

/* =========================
   GET : NG 詳細取得
   ========================= */
export async function GET(
  _req: Request,
  { params }: Ctx
) {
  const { ng_id } = params

  const supabase = createClient()

  const { data, error } = await supabase
    .from('customer_ng')
    .select('*')
    .eq('id', ng_id)
    .single()

  if (error) {
    return NextResponse.json(
      { error: 'db error' },
      { status: 500 }
    )
  }

  if (!data) {
    return NextResponse.json(
      { error: 'not found' },
      { status: 404 }
    )
  }

  return NextResponse.json({ item: data })
}

/* =========================
   DELETE : NG 解除（論理削除）
   ========================= */
export async function DELETE(
  _req: Request,
  { params }: Ctx
) {
  const { ng_id } = params

  const supabase = createClient()

  const { data, error } = await supabase
    .from('customer_ng')
    .update({
      is_active: false,
    })
    .eq('id', ng_id)
    .select()
    .single()

  if (error) {
    return NextResponse.json(
      { error: 'failed' },
      { status: 500 }
    )
  }

  if (!data) {
    return NextResponse.json(
      { error: 'not found' },
      { status: 404 }
    )
  }

  return NextResponse.json({ ok: true })
}
