import TopImageSlider from '@/app/shops/components/TopImageSlider'
import InstantHimeSection from './components/InstantHimeSection'
import { DayShiftSection } from '@/components/shops/DayShiftSection'

export default function ShopPage({
  params,
}: {
  params: { shop_id: string }
}) {
  return (
    <div className="w-full min-h-screen bg-white pb-20 overflow-x-hidden">
      <div className="max-w-md mx-auto p-4 space-y-8">

        {/* 🔥 追加 */}
        <TopImageSlider shopId={params.shop_id} />

        <InstantHimeSection shopId={params.shop_id} />
        <DayShiftSection shopId={params.shop_id} />

      </div>
    </div>
  )
}