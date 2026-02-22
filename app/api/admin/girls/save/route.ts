import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAdminShopId } from '@/lib/admin/getShopId'

export async function POST(req: Request) {
  const supabase = await createClient()
  const shop_id = await getAdminShopId()
  const { data: { user } } = await supabase.auth.getUser()

  // 認証チェック
  if (!user || !shop_id) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  try {
    const { girl_id, form, images, options } = await req.json()

    if (!girl_id) {
      return NextResponse.json({ error: 'girl_id is required' }, { status: 400 })
    }

    // ✅ トークンを除外して保護
    const { hime_deco_token, ...rest } = form

    const updateData = {
      name: rest.name,
      age: rest.age,
      comment: rest.comment,
      height: rest.height,
      bust: rest.bust,
      waist: rest.waist,
      hip: rest.hip,
      cup: rest.cup,
      blood_type: rest.blood_type,
      skill: rest.skill,
      favorite_food: rest.favorite_food,
      favorite_type: rest.favorite_type,
      lookalike: rest.lookalike,
      hobby: rest.hobby,
      holiday_activity: rest.holiday_activity,
      blog_url: rest.blog_url,
      x_id: rest.x_id,
      instagram_id: rest.instagram_id,
      hime_deco_enabled: Boolean(rest.hime_deco_enabled),
      updated_at: new Date().toISOString()
    }

    // 1. プロフィール更新 (shop_idで範囲を限定)
    const { error: girlErr } = await supabase
      .from('girls')
      .update(updateData)
      .eq('id', girl_id)
      .eq('shop_id', shop_id)

    if (girlErr) throw girlErr

    // 2. 画像の更新（一度削除して再挿入）
    await supabase.from('girl_images').delete().eq('girl_id', girl_id)
    if (images?.length) {
      const imgRows = images.map((img: { image_url: string; sort_order: number }) => ({
        girl_id,
        shop_id,
        image_url: img.image_url,
        sort_order: img.sort_order
      }))
      const { error: insImgErr } = await supabase.from('girl_images').insert(imgRows)
      if (insImgErr) throw insImgErr
    }

    // 3. オプションの更新
    await supabase.from('girl_options').delete().eq('girl_id', girl_id)
    if (options?.length) {
      const optRows = options.map((oid: string) => ({
        girl_id,
        option_id: oid,
        shop_id,
      }))
      const { error: insOptErr } = await supabase.from('girl_options').insert(optRows)
      if (insOptErr) throw insOptErr
    }

    return NextResponse.json({ ok: true })
  } catch (e: any) {
    console.error('Save Error:', e.message)
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}