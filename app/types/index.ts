export type Reservation = {
  id: string
  shop_id: string
  girl_id: string | null
  start_time: string
  end_time: string
  status: string
  course_id?: string | null

  course?: {
    id: string
    name: string
  } | null

  girls?: {
    id: string
    name: string
  } | null
}
