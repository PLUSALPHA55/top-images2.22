import { useState, useEffect } from 'react'
import { isInstantNow } from '@/lib/time/isInstantNow'



export type CustomerReservation = {
  reservation_id: string
  start_at: string
  end_at: string
  status: string
  girl_id: string | null
  girl_name: string | null
  course_name: string | null
  price: number | null
  isInstant: boolean 
}

function isReservationLike(v: any): v is { start_at: string; end_at: string } {
  return v && typeof v.start_at === 'string' && typeof v.end_at === 'string'
}

export function useCustomerReservations(customerId: string | undefined) {
  const [data, setData] = useState<CustomerReservation[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!customerId) return

    const fetchHistory = async () => {
      try {
        setLoading(true)
        const res = await fetch(`/api/admin/customers/${customerId}/reservations`)
        const json = await res.json()
        
        const items = Array.isArray(json.items) 
          ? json.items
              .filter(isReservationLike)
              .map((r: any) => ({
                ...r,
                // 即ヒメ判定をここで確定
                isInstant: isInstantNow(r.start_at, r.end_at)
              }))
          : []

        setData(items)
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }

    fetchHistory()
  }, [customerId])

  return { data, loading }
}
