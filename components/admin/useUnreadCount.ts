'use client'

import { useEffect, useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'

type UseUnreadCountArgs = {
  shopId?: string
  adminId?: string
}

type UseUnreadCountResult = {
  count: number
  loading: boolean
  error: string | null
}

export function useUnreadCount(
  args?: UseUnreadCountArgs
): UseUnreadCountResult {
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        setLoading(true)

        /**
         * shopId / adminId がまだ無い段階では
         * 👉 未読 0 として安全に扱う
         */
        if (!args?.shopId || !args?.adminId) {
          if (!cancelled) {
            setCount(0)
            setLoading(false)
          }
          return
        }

        const { data, error } = await supabase.rpc(
          'get_admin_unread_count',
          {
            p_shop_id: args.shopId,
            p_admin_id: args.adminId,
          }
        )

        if (error) throw error

        if (!cancelled) {
          setCount(data ?? 0)
        }
      } catch (e: any) {
        if (!cancelled) {
          setError(e.message ?? 'unread count error')
          setCount(0)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [args?.shopId, args?.adminId])

  return { count, loading, error }
}
