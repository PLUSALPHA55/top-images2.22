import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   GET
   ========================= */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)

  const shop_id = searchParams.get('shop_id')
  const date = searchParams.get('date')

  if (!shop_id || !date) {
    return NextResponse.json(
      { error: 'Missing parameters' },
      { status: 400 }
    )
  }

  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  const { data, error } = await supabase
    .from('reservations')
    .select('*')
    .eq('shop_id', shop_id)
    .eq('date', date)
    .order('start_time', { ascending: true })

  if (error) {
    console.error('[reservations:list]', error)
    return NextResponse.json(
      { error: 'failed' },
      { status: 500 }
    )
  }

  return NextResponse.json(data ?? [])
}
