export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   GET
   ========================= */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const q = searchParams.get('q')?.trim()

    // 検索ワードなし → 空配列
    if (!q) {
      return NextResponse.json({ results: [] })
    }

    // ✅ Supabase（同期・await しない）
    const supabase = createClient()

    /**
     * reservations を起点に customers を LEFT JOIN
     * ※ 外部キーがなくても Supabase は LEFT JOIN 可能
     */
    const { data, error } = await supabase
      .from('reservations')
      .select(`
        id,
        status,
        start_time,
        end_time,
        customer_id,
        customers (
          id,
          name,
          phone
        )
      `)
      .or(
        `
        id.ilike.%${q}%,
        status.ilike.%${q}%,
        customers.name.ilike.%${q}%,
        customers.phone.ilike.%${q}%
        `
      )
      .order('start_time', { ascending: false })
      .limit(50)

    if (error) {
      console.error('[admin/search]', error)
      return NextResponse.json({ results: [] })
    }

    return NextResponse.json({
      results: data ?? [],
    })
  } catch (e) {
    console.error('[admin/search]', e)
    return NextResponse.json(
      { results: [] },
      { status: 500 }
    )
  }
}
