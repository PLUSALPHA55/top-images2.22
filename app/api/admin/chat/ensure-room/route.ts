import { adminSupabase } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'

export async function POST(req: Request) {
  const { reservation_id } = await req.json()

  const { data: room } = await adminSupabase
    .from('chat_rooms')
    .select('id')
    .eq('reservation_id', reservation_id)
    .single()

  if (room) return NextResponse.json(room)

  const { data: newRoom } = await adminSupabase
    .from('chat_rooms')
    .insert({ reservation_id })
    .select()
    .single()

  return NextResponse.json(newRoom)
}
