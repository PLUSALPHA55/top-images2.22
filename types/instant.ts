// /types/instant.ts

export const INSTANT_STATUS = {
  INSTANT: 'instant',
  NEXT: 'next',
  OFF: 'off',
  CLOSED: 'closed',
} as const

export type InstantStatus =
  (typeof INSTANT_STATUS)[keyof typeof INSTANT_STATUS]

export type InstantHimeItem = {
  girl_id: string
  girl_name: string
  shop_id: string
  status: InstantStatus
  next_at: string | null
}

export type InstantHimeResult = InstantHimeItem
