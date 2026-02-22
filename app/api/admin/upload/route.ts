import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { randomUUID } from 'crypto'

export async function POST(req: Request) {
  const supabase = createClient()

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const girlId = formData.get('girl_id') as string | null
  const shopId = formData.get('shop_id') as string | null

  if (!file || !girlId || !shopId) {
    return NextResponse.json(
      { ok: false, error: 'file, girl_id, shop_id required' },
      { status: 400 }
    )
  }

  const ext = file.name.split('.').pop()
  const filename = `${randomUUID()}.${ext}`

  const now = new Date()
  const path = `shop_${shopId}/girl_${girlId}/${now.getFullYear()}/${String(
    now.getMonth() + 1
  ).padStart(2, '0')}/${filename}`

  const { error } = await supabase.storage
    .from('girl-diaries')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 }
    )
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from('girl-diaries').getPublicUrl(path)

  return NextResponse.json({
    ok: true,
    url: publicUrl,
  })
}
