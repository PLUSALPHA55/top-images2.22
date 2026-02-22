import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   Next.js 15 params
   ========================= */
type Ctx = {
  params: Promise<{ id: string }>
}

/* =========================
   POST : NG 顧客登録
   ========================= */
export async function POST(
  req: Request,
  { params }: Ctx
) {
  const { id } = await params

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object' || !('ng_type' in body)) {
    return NextResponse.json(
      { error: 'invalid body' },
      { status: 400 }
    )
  }

  // 型ガード
  const ng_type =
    typeof (body as Record<string, unknown>).ng_type === 'string'
      ? (body as Record<string, unknown>).ng_type
      : null
  const reason =
    typeof (body as Record<string, unknown>).reason === 'string'
      ? (body as Record<string, unknown>).reason
      : null

  if (!ng_type) {
    return NextResponse.json(
      { error: 'invalid ng_type' },
      { status: 400 }
    )
  }

  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  const { error } = await supabase
    .from('customer_ng')
    .insert({
      customer_id: id,
      ng_type,
      reason,
    })

  if (error) {
    console.error('[customer_ng]', error)
    return NextResponse.json(
      { error: 'failed' },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true })
}
