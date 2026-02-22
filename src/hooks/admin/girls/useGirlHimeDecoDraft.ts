// src/hooks/admin/girls/useGirlHimeDecoDraft.ts
'use client'

import { useState } from 'react'

export type HimeDecoDraft = {
  enabled: boolean
  url: string | null
  qr_url: string | null
}

export function useGirlHimeDecoDraft(initial?: Partial<HimeDecoDraft>) {
  const [state, setState] = useState<HimeDecoDraft>({
    enabled: initial?.enabled ?? false,
    url: initial?.url ?? null,
    qr_url: initial?.qr_url ?? null,
  })

  const update = <K extends keyof HimeDecoDraft>(
    key: K,
    value: HimeDecoDraft[K]
  ) => {
    setState(prev => ({ ...prev, [key]: value }))
  }

  return {
    state,
    update,
  }
}
