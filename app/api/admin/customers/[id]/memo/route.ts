import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   Next.js 15 params
   ========================= */
type Ctx = {
  params: Promise<{ id: string }>
}

/* =========================
   POST : 顧客メモ更新
   ========================= */
export async function POST(
  req: Request,
  { params }: Ctx
) {
  const { id } = await params

  const body = await req.json().catch(() => null)
  const memo = body?.memo

  if (typeof memo !== 'string') {
    return NextResponse.json(
      { error: 'invalid memo' },
      { status: 400 }
    )
  }

  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  const { error } = await supabase
    .from('customers')
    .update({ memo })
    .eq('id', id)

  if (error) {
    console.error('[customers/memo]', error)
    return NextResponse.json(
      { error: 'update failed' },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true })
}
