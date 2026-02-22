// components/ReservationDetailTable.tsx
import type { ReservationOption } from '../types'

type Props = {
  details: ReservationOption[]
}

export default function ReservationDetailTable({ details }: Props) {
  return (
    <div className="border rounded bg-white overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-gray-50">
          <tr>
            <th className="text-left p-2">内容</th>
            <th className="text-right p-2">金額</th>
          </tr>
        </thead>
        <tbody>
          {details.map((d) => (
            <tr key={d.id} className="border-t">
              <td className="p-2">{d.name}</td>
              <td className="p-2 text-right">
                ¥{d.price.toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
