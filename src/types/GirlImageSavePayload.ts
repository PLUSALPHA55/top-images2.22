// src/types/GirlImageSavePayload.ts
export type GirlImageSavePayload = {
  id: string
  order: number
  status: 'keep' | 'add' | 'remove'
  image_url: string | null
}