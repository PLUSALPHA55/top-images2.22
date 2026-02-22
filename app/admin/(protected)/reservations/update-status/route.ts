export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { adminSupabase } from '@/lib/supabase/admin'

export async function POST(req: Request) {
  const body = await req.json()
  const { id, status } = body as {
    id: string
    status: 'confirmed' | 'cancelled'
  }

  if (!id || !status) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 })
  }

  const { error } = await adminSupabase
    .from('reservations')
    .update({ status })
    .eq('id', id)

  if (error) {
    console.error('[update-status]', error)
    return NextResponse.json({ error: 'update failed' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
