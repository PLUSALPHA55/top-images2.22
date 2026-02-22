// app/api/admin/girl-diaries/[id]/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Params = {
  params: {
    id: string
  }
}

/* =========================
   DELETE: 写メ日記削除（論理削除）
========================= */
export async function DELETE(
  _req: Request,
  { params }: Params
) {
  const supabase = createClient()
  const { id } = params

  if (!id) {
    return NextResponse.json(
      { ok: false, error: 'id missing' },
      { status: 400 }
    )
  }

  const { error } = await supabase
    .from('girl_diaries')
    .update({ is_active: false })
    .eq('id', id)

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true })
}

/* =========================
   PUT: 写メ日記編集（画像差替＋本文）
========================= */
export async function PUT(
  req: Request,
  { params }: Params
) {
  const supabase = createClient()
  const body = await req.json()

  const { image_url, body: text } = body ?? {}

  if (!params.id || !image_url) {
    return NextResponse.json(
      { ok: false, error: 'id and image_url are required' },
      { status: 400 }
    )
  }

  const { error } = await supabase
    .from('girl_diaries')
    .update({
      image_url,
      body: text ?? null,
    })
    .eq('id', params.id)

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    )
  }

  return NextResponse.json({ ok: true })
}
