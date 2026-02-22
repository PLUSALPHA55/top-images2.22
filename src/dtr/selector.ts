// src/dtr/selector.ts
import { createClient } from '@/lib/supabase/server'

export type DtrContext = {
  weather?: string
  area?: string
  user?: string
}

export type DtrRow = {
  dtr_key: string
  h1: string
  sub: string
  cta: string
  priority?: number
  ab_group?: string | null
  ab_weight?: number | null
}

export type DtrResult = {
  dtr_key: string
  h1: string
  sub: string
  cta: string
}

/**
 * 重み付きランダム選択
 */
function pickByWeight(rows: DtrRow[]): DtrRow {
  const total = rows.reduce(
    (sum, r) => sum + (r.ab_weight ?? 100),
    0
  )

  let rand = Math.random() * total

  for (const row of rows) {
    rand -= row.ab_weight ?? 100
    if (rand <= 0) return row
  }

  return rows[0]
}

/**
 * DTR 最終決定ロジック（priority → AB）
 */
export async function selectDTR(
  shopId: string,
  context: DtrContext
): Promise<DtrResult> {
  const supabase = createClient()

  const dtrKey = [
    context.weather && `weather:${context.weather}`,
    context.area && `area:${context.area}`,
    context.user && `user:${context.user}`,
  ]
    .filter(Boolean)
    .join('|')

  const { data, error } = await supabase
    .from('shop_dtr_overrides')
    .select(
      `
      dtr_key,
      h1,
      sub,
      cta,
      priority,
      ab_group,
      ab_weight
    `
    )
    .eq('shop_id', shopId)
    .eq('dtr_key', dtrKey)
    .eq('is_active', true)

  if (error || !data || data.length === 0) {
    // フォールバック
    return {
      dtr_key: 'fallback',
      h1: '本日もご案内可能です',
      sub: 'ご希望の時間帯でご予約ください',
      cta: '空き状況を見る',
    }
  }

  /**
   * ① priority 最大のものだけに絞る
   */
  const maxPriority = Math.max(...data.map(d => d.priority ?? 0))
  const priorityRows = data.filter(
    d => (d.priority ?? 0) === maxPriority
  )

  /**
   * ② AB テスト（複数あれば重み抽選）
   */
  const picked =
    priorityRows.length === 1
      ? priorityRows[0]
      : pickByWeight(priorityRows)

  return {
    dtr_key: picked.dtr_key,
    h1: picked.h1,
    sub: picked.sub,
    cta: picked.cta,
  }
}
