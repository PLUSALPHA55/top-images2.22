import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(req: Request) {
  const supabase = createClient()

  const { searchParams } = new URL(req.url)
  const at = searchParams.get('at')

  if (!at) {
    return NextResponse.json({ error: 'AT_REQUIRED' }, { status: 400 })
  }

  const target = new Date(at)
  const dateStr = target.toISOString().split('T')[0]

  const { data, error } = await supabase
    .from('shifts')
    .select('therapist_id, date, start_time, end_time, status')
    .eq('date', dateStr)
    .eq('status', 'time') // ← 修正

  if (error) {
    console.error(error)
    return NextResponse.json({ error: 'SHIFT_FETCH_FAILED' }, { status: 500 })
  }

  const girlIds =
    data?.map((s) => s.therapist_id) ?? []

  return NextResponse.json({ girl_ids: girlIds })
}
