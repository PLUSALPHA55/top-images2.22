import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   GET
   ========================= */
export async function GET(req: Request) {
  // ✅ Supabase（同期・await しない）
  const supabase = createClient()

  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q')
  const onlyNg = searchParams.get('ng') === '1'

  let query = supabase
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false })

  if (q) {
    query = query.or(`name.ilike.%${q}%,phone.ilike.%${q}%`)
  }

  if (onlyNg) {
    query = query.eq('is_ng', true)
  }

  const { data, error } = await query
  if (error) {
    console.error('[customers/search]', error)
    return NextResponse.json({ customers: [] })
  }

  return NextResponse.json({ customers: data ?? [] })
}
