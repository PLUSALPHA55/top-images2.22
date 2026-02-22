import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(
  req: Request,
  { params }: { params: { shop_id: string } }
) {
  const supabase = createClient()

  const { data: profile } = await supabase
    .from('shop_profiles')
    .select('cover_urls_md, cover_urls_sm')
    .eq('shop_id', params.shop_id)
    .single()

  if (!profile) {
    return NextResponse.json({ images: [] })
  }

  const images = [
    ...(profile.cover_urls_md ?? []),
    ...(profile.cover_urls_sm ?? []),
  ]

  return NextResponse.json({ images })
}