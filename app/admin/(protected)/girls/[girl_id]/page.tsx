import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import GirlEditor from '@/components/admin/girls/GirlEditor'

export default async function GirlEditPage({
  params,
}: {
  params: Promise<{ girl_id: string }>
}) {
  // ✅ Next.js 15: params は await して取得
  const { girl_id } = await params
  const supabase = await createClient()

  // ✅ 1. キャスト基本情報の取得
  const { data: girl, error: girlError } = await supabase
    .from('girls')
    .select('*')
    .eq('id', girl_id)
    .single()

  if (girlError || !girl) {
    return notFound()
  }

  // ✅ 2. キャスト画像の取得（並び順通り）
  const { data: images } = await supabase
    .from('girl_images')
    .select('*')
    .eq('girl_id', girl_id)
    .order('sort_order', { ascending: true })

  // ✅ GirlEditor に渡すための initialForm を整形
  const initialForm = {
    ...girl,
    // hime_deco_token は DB から取得したものをそのまま初期値へ（UI側で隠蔽）
    hime_deco_enabled: !!girl.hime_deco_enabled,
  }

  return (
    <div className="p-6 bg-[#f0f4f8] min-h-screen">
      <GirlEditor
        girlId={girl_id}
        initialForm={initialForm}
        initialImages={images || []}
      />
    </div>
  )
}