'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

type BaseProps = {
  className?: string
  label?: string
  disabled?: boolean
}

type ReservationProps = BaseProps & {
  reservationId: string
  girlId?: never
  shopId?: never
}

type InstantHimeProps = BaseProps & {
  reservationId?: never
  girlId: string
  shopId: string
}

type Props = ReservationProps | InstantHimeProps

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null
}

export default function OpenChatButton(props: Props) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const label = props.label ?? 'チャットを開く'

  const onClick = async () => {
    if (loading || props.disabled) return
    setLoading(true)

    const body =
      'reservationId' in props
        ? { reservation_id: props.reservationId }
        : { girl_id: props.girlId, shop_id: props.shopId }

    try {
      const res = await fetch('/api/admin/chat/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        console.error('[OpenChatButton] failed', res.status)
        setLoading(false)
        return
      }

      const jsonUnknown: unknown = await res.json()
      if (!isRecord(jsonUnknown) || typeof jsonUnknown.room_id !== 'string') {
        console.error('[OpenChatButton] invalid response', jsonUnknown)
        setLoading(false)
        return
      }

      router.push(`/admin/chat/${jsonUnknown.room_id}`)
    } catch (e) {
      console.error('[OpenChatButton] error', e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={onClick}
      disabled={loading || props.disabled}
      className={props.className}
    >
      {loading ? '開いています…' : label}
    </button>
  )
}
