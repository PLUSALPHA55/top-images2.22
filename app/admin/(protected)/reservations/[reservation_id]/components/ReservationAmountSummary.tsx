'use client'

type Detail = {
  id: string
  price?: number | null
}

type Discount = {
  id: string
  amount: number
}

type Props = {
  details: Detail[]
  discounts: Discount[]
  totalPrice?: number | null
}

export default function ReservationAmountSummary({
  details,
  discounts,
  totalPrice,
}: Props) {
  const subTotal = details.reduce((sum, d) => {
    return sum + (d.price ?? 0)
  }, 0)

  const adjustmentTotal = discounts.reduce((sum, d) => {
    return sum + d.amount
  }, 0)

  const finalTotal =
    totalPrice ?? subTotal + adjustmentTotal

  return (
    <section className="bg-white rounded border p-4 space-y-4">
      <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">
        金額サマリー
      </h3>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600">小計</span>
          <span className="font-mono">
            ¥{subTotal.toLocaleString()}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-600">調整合計</span>
          <span
            className={`font-mono ${
              adjustmentTotal < 0
                ? 'text-red-600'
                : 'text-gray-900'
            }`}
          >
            ¥{adjustmentTotal.toLocaleString()}
          </span>
        </div>

        <hr />

        <div className="flex justify-between text-lg font-bold">
          <span>最終請求額</span>
          <span className="font-mono text-blue-700">
            ¥{finalTotal.toLocaleString()}
          </span>
        </div>
      </div>
    </section>
  )
}
