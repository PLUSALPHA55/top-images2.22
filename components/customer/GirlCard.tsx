import { useInstantHime } from '@/hooks/useInstantHime'
import OpenInstantChatButton from '@/components/admin/OpenInstantChatButton'

type Props = {
  girlId: string
  shopId: string
}

export default function GirlCard({ girlId, shopId }: Props) {
  const { instant, loading } = useInstantHime(girlId, shopId)

  if (loading || !instant) return null

  return (
    <div className="space-y-2">
      {/* 既存：即ヒメ表示 */}
      {/* <InstantHimeLabel status={instant.status} nextAt={instant.next_at} /> */}

      {/* 🔥 主CTA */}
      <OpenInstantChatButton
        girlId={girlId}
        shopId={shopId}
        status={instant.status}
      />
    </div>
  )
}
