// app/api/admin/upload/girl-diary-image/route.ts
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { v4 as uuidv4 } from 'uuid'

export async function POST(req: Request) {
  const cookieStore = cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          return cookieStore.get(name)?.value
        },
      },
    }
  )

  const formData = await req.formData()

  const file = formData.get('file') as File | null
  const girlId = formData.get('girl_id') as string | null
  const shopId = formData.get('shop_id') as string | null

  if (!file || !girlId || !shopId) {
    return NextResponse.json(
      { error: 'file, girl_id, shop_id は必須です' },
      { status: 400 }
    )
  }

  const ext = file.name.split('.').pop() ?? 'webp'
  const fileName = `${uuidv4()}.${ext}`

  const path = `${shopId}/${girlId}/${fileName}`

  const { error } = await supabase.storage
    .from('girl-diaries')
    .upload(path, file, {
      upsert: false,
      contentType: file.type,
    })

  if (error) {
    console.error('[girl-diary-upload]', error)
    return NextResponse.json({ error: 'upload failed' }, { status: 500 })
  }

  const { data } = supabase.storage
    .from('girl-diaries')
    .getPublicUrl(path)

  return NextResponse.json({
    url: data.publicUrl,
  })
}
