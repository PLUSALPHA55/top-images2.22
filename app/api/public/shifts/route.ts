import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)

  const weekStart = searchParams.get('week_start')
  const shopId = searchParams.get('shop_id')

  if (!weekStart || !shopId) {
    return NextResponse.json(
      { error: 'missing params' },
      { status: 400 }
    )
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          return cookies().get(name)?.value
        },
      },
    }
  )

  const { data, error } = await supabase.rpc(
    'public_weekly_girls_with_shifts',
    {
      p_shop_id: shopId,
      p_week_start: weekStart,
    }
  )

  if (error) {
    console.error('[public/shifts]', error)
    return NextResponse.json(
      { error: 'failed to fetch shifts' },
      { status: 500 }
    )
  }

  return NextResponse.json({
    week_start: weekStart,
    shop_id: shopId,
    rows: data ?? [],
  })
}
