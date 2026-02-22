export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/* =========================
   GET
   ========================= */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)

    const shop_id = searchParams.get('shop_id')
    const limit = Number(searchParams.get('limit') ?? 20)
    const offset = Number(searchParams.get('offset') ?? 0)

    if (!shop_id) {
      return NextResponse.json(
        { error: 'shop_id is required' },
        { status: 400 }
      )
    }

    // ✅ Supabase（同期・await しない）
    const supabase = createClient()

    /* =========================
       注意顧客一覧（noshow >= 2）
       ========================= */
    const { data, error } = await supabase
      .from('customers')
      .select(`
        id,
        name,
        phone,
        noshow_count,
        is_booking_blocked,
        blocked_reason,
        blocked_at,
        created_at
      `)
      .eq('shop_id', shop_id)
      .gte('noshow_count', 2)
      .order('noshow_count', { ascending: false })
      .order('blocked_at', { ascending: false, nullsFirst: false })
      .range(offset, offset + limit - 1)

    if (error) {
      console.error('[customers/attention]', error)
      return NextResponse.json(
        { error: 'failed to fetch customers' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      items: data ?? [],
      meta: {
        limit,
        offset,
        count: data?.length ?? 0,
      },
    })
  } catch (e) {
    console.error('[customers/attention]', e)
    return NextResponse.json(
      { error: 'failed' },
      { status: 500 }
    )
  }
}
