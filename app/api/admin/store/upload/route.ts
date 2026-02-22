import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: Request) {
  const supabase = createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
  }

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const type = formData.get('type') as 'icon' | 'cover'

  if (!file || !type) {
    return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 })
  }

  const { data: shop, error: shopError } = await supabase
    .from('shops')
    .select('id')
    .single()

  if (shopError || !shop) {
    return NextResponse.json({ error: 'SHOP_NOT_FOUND' }, { status: 404 })
  }

  const path = `shops/${shop.id}/${type}.webp`

  const buffer = Buffer.from(await file.arrayBuffer())

  const { error } = await supabase.storage
    .from('shop-images')
    .upload(path, buffer, {
      upsert: true,
      contentType: 'image/webp',
    })

  if (error) {
    return NextResponse.json({ error: 'UPLOAD_FAILED' }, { status: 500 })
  }

  const { data: publicUrl } = supabase.storage
    .from('shop-images')
    .getPublicUrl(path)

  return NextResponse.json({ url: publicUrl.publicUrl })
}
