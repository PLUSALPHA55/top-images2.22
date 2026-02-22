import { SupabaseClient } from '@supabase/supabase-js'

type ApplyScoreParams = {
  supabase: SupabaseClient
  customer_id: string
  delta: number
  reason: string
  reservation_id?: string
  logic_version: string
}

export async function applyCustomerScore({
  supabase,
  customer_id,
  delta,
  reason,
  reservation_id,
  logic_version,
}: ApplyScoreParams) {
  // 現在スコア取得（なければ0）
  const { data: customer } = await supabase
    .from('customers')
    .select('id, score')
    .eq('id', customer_id)
    .single()

  const currentScore = Number(customer?.score ?? 0)
  const nextScore = currentScore + delta

  // customers 更新（数値だけ保持）
  await supabase
    .from('customers')
    .update({ score: nextScore })
    .eq('id', customer_id)

  // ルール実行ログ（必須）
  await supabase.from('rule_logs').insert({
    customer_id,
    reservation_id,
    delta,
    reason,
    logic_version,
    is_active: true,
    is_countable: true,
  })

  return { before: currentScore, after: nextScore }
}
