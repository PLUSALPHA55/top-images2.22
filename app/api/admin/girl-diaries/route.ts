// app/api/admin/girl-diaries/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   GET: 写メ日記一覧（暫定・確認用）
   ※ 有効/期限条件はまだ使わない
========================= */
export async function GET() {
  const supabase = createClient()

  const { data, error } = await supabase
    .from('girl_diaries')
    .select(`
      id,
      girl_id,
      shop_id,
      body,
      image_url,
      created_at
    `)
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    )
  }

  return NextResponse.json({
    ok: true,
    items: data ?? [],
  })
}

/* =========================
   POST: 写メ日記作成（暫定）
========================= */
export async function POST(req: Request) {
  const supabase = createClient()
  const body = await req.json()

  const { girl_id, shop_id, image_url, body: text } = body ?? {}

  if (!girl_id || !shop_id || !image_url) {
    return NextResponse.json(
      { ok: false, error: 'girl_id, shop_id, image_url are required' },
      { status: 400 }
    )
  }

  const { error } = await supabase
    .from('girl_diaries')
    .insert({
      girl_id,
      shop_id,
      image_url,
      body: text ?? null,
    })

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true })
}
