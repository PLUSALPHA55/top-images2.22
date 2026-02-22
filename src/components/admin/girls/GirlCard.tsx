import type { AdminGirl } from '@/types/admin/girls'

type Props = {
  girl: AdminGirl
}

export default function GirlCard({ girl }: Props) {
  // ★ 二重保険（本番SaaSでは必須）
  if (!girl) return null

  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="font-medium text-neutral-900">
        {girl.name}
      </div>

      <div className="mt-1 text-xs text-neutral-500">
        {girl.is_active ? '掲載中' : '非掲載'}
      </div>
    </div>
  )
}
