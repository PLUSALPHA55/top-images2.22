import GirlsList from '@/components/admin/girls/GirlsList'
import { createClient } from '@/lib/supabase/server'

export default async function AdminGirlsPage() {
  const supabase = createClient()

  // 🔐 認証確認
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return <div>unauthorized</div>
  }

  // 🏬 shop_id取得
  const { data: admin } = await supabase
    .from('admins')
    .select('shop_id')
    .eq('user_id', user.id)
    .single()

  if (!admin?.shop_id) {
    return <div>admin_not_found</div>
  }

  // 👩 girls取得
  const { data: girls, error } = await supabase
    .from('girls')
    .select(`
      id,
      name,
      is_active,
      sort_order,
      hime_deco_enabled,
      girl_images (
        image_url,
        sort_order
      )
    `)
    .eq('shop_id', admin.shop_id)
    .is('deleted_at', null)
    .order('sort_order')

  if (error) {
    return <div>failed_to_fetch</div>
  }

  // 📅 今日の日付（JST基準）
  const today = new Date().toISOString().slice(0, 10)

  const { data: shifts } = await supabase
    .from('shifts')
    .select('therapist_id, start_time, end_time')
    .eq('shop_id', admin.shop_id)
    .eq('date', today)

  // 🔗 マージ
  const merged =
    (girls ?? []).map((g) => {
      const shift = shifts?.find((s) => s.therapist_id === g.id)

      return {
        ...g,
        work_start: shift
          ? new Date(shift.start_time).toLocaleTimeString('ja-JP', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : null,
        work_end: shift
          ? new Date(shift.end_time).toLocaleTimeString('ja-JP', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : null,
      }
    })

  const result = { ok: true as const, data: merged }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">女性管理</h1>
      <GirlsList result={result} />
    </div>
  )
}
