import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Girl = {
  id: string
  name: string
}

type Course = {
  id: string
  name: string
  duration_minutes: number
  base_price: number
  nomination_fee_free: number
  nomination_fee_nomination: number
  nomination_fee_main: number
}

type ShopOption = {
  id: string
  name: string
  price: number
  duration_minutes: number | null
}

export async function GET() {
  const supabase = createClient()

  try {
    // ================================
    // ① 認証チェック
    // ================================
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (!user || authError) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED' },
        { status: 401 }
      )
    }

    // ================================
    // ② owner_id で店舗特定（1000店舗SaaS正解）
    // ================================
    const { data: shop, error: shopError } = await supabase
      .from('shops')
      .select('id')
      .eq('owner_id', user.id)
      .single()

    if (shopError || !shop) {
      return NextResponse.json(
        { error: 'SHOP_NOT_FOUND' },
        { status: 400 }
      )
    }

    const shopId = shop.id

    // ================================
    // ③ 有効キャスト取得
    // ================================
    const { data: girls, error: girlsError } = await supabase
      .from('girls')
      .select('id, name')
      .eq('shop_id', shopId)
      .eq('is_active', true)
      .order('sort_order')

    if (girlsError) {
      return NextResponse.json(
        { error: 'GIRLS_FETCH_FAILED' },
        { status: 500 }
      )
    }

    // ================================
    // ④ 有効コース取得
    // ================================
    const { data: courses, error: coursesError } = await supabase
      .from('courses')
      .select(`
        id,
        name,
        duration_minutes,
        base_price,
        nomination_fee_free,
        nomination_fee_nomination,
        nomination_fee_main
      `)
      .eq('shop_id', shopId)
      .eq('is_active', true)
      .order('sort_order')

    if (coursesError) {
      return NextResponse.json(
        { error: 'COURSES_FETCH_FAILED' },
        { status: 500 }
      )
    }

    // ================================
    // ⑤ 店舗オプション取得
    // ================================
    const { data: shopOptions, error: shopOptionsError } = await supabase
      .from('shop_options')
      .select('id, name, price, duration_minutes')
      .eq('shop_id', shopId)
      .eq('is_active', true)

    if (shopOptionsError) {
      return NextResponse.json(
        { error: 'OPTIONS_FETCH_FAILED' },
        { status: 500 }
      )
    }

    // ================================
    // ⑥ キャスト対応オプション取得
    // ================================
    const { data: girlOptions, error: girlOptionsError } = await supabase
      .from('girl_options')
      .select('girl_id, option_id')
      .eq('shop_id', shopId)

    if (girlOptionsError) {
      return NextResponse.json(
        { error: 'GIRL_OPTIONS_FETCH_FAILED' },
        { status: 500 }
      )
    }

    // ================================
    // ⑦ optionsByGirl 構築（高速Map使用）
    // ================================
    const optionsByGirl: Record<string, ShopOption[]> = {}

    ;(girls ?? []).forEach((g: Girl) => {
      optionsByGirl[g.id] = []
    })

    const optionMap = new Map<string, ShopOption>()
    ;(shopOptions ?? []).forEach((opt: ShopOption) => {
      optionMap.set(opt.id, opt)
    })

    ;(girlOptions ?? []).forEach((go: { girl_id: string; option_id: string }) => {
      const opt = optionMap.get(go.option_id)
      if (!opt) return

      if (!optionsByGirl[go.girl_id]) {
        optionsByGirl[go.girl_id] = []
      }

      optionsByGirl[go.girl_id].push(opt)
    })

    // ================================
    // ✅ 正式レスポンス
    // ================================
    return NextResponse.json({
      shop_id: shopId,
      girls: (girls ?? []) as Girl[],
      courses: (courses ?? []) as Course[],
      optionsByGirl,
    })

  } catch (err: any) {
    console.error('[CREATE_DATA_ERROR]', err)
    return NextResponse.json(
      { error: 'SERVER_ERROR' },
      { status: 500 }
    )
  }
}
