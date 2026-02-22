'use client'

import InstantHimeBadge from './InstantHimeBadge'

type Girl = {
  id: string
  name: string
  is_instant: boolean // 即ヒメ判定済み前提
}

type Props = {
  girls: Girl[]
  instantOnly: boolean // ← 店舗設定ON/OFF
}

export default function InstantHimeSection({
  girls,
  instantOnly,
}: Props) {
  if (!girls.length) return null

  // 🔥 表示対象を切り替えるだけ
  const visibleGirls = instantOnly
    ? girls.filter((g) => g.is_instant)
    : girls

  if (!visibleGirls.length) return null

  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        ⚡ 今すぐ案内できる女性
      </h2>

      <div className="flex gap-3 overflow-x-auto pb-2">
        {visibleGirls.map((g, i) => (
          <div
            key={g.id}
            className="relative min-w-[140px] rounded-lg border bg-white p-3"
          >
            <div className="absolute right-2 top-2">
              <InstantHimeBadge first={i === 0} />
            </div>

            <div className="mt-6 font-medium">{g.name}</div>
          </div>
        ))}
      </div>
    </section>
  )
}
