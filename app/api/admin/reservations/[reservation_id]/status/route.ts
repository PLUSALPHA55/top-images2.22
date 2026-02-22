import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * 許可ステータス（凍結）
 */
type StatusType =
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'canceled'
  | 'no_show'

export async function PATCH(
  req: Request,
  { params }: { params: { reservation_id: string } }
) {
  const supabase = createClient()

  try {
    /* ===============================
       ① 認証
    =============================== */
    const { data: auth, error: authError } =
      await supabase.auth.getUser()

    if (authError || !auth?.user) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED' },
        { status: 401 }
      )
    }

    const { reservation_id } = params
    if (!reservation_id) {
      return NextResponse.json(
        { error: 'INVALID_ID' },
        { status: 400 }
      )
    }

    /* ===============================
       ② Body検証
    =============================== */
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'INVALID_BODY' },
        { status: 400 }
      )
    }

    const status = (body as { status?: StatusType }).status
    const cancel_reason =
      (body as { cancel_reason?: string | null })
        .cancel_reason ?? null

    const allowed: StatusType[] = [
      'pending',
      'confirmed',
      'completed',
      'canceled',
      'no_show',
    ]

    if (!status || !allowed.includes(status)) {
      return NextResponse.json(
        { error: 'INVALID_STATUS' },
        { status: 400 }
      )
    }

    /* ===============================
       ③ DB主導：RPCのみ呼ぶ（APIでupdateしない）
       - status/cancel_reason/updated_at
       - stats更新（customer_idあり＋確定ステータスのみ）
    =============================== */
    const { error: rpcError } = await supabase.rpc(
      'handle_reservation_status_change',
      {
        p_reservation_id: reservation_id,
        p_new_status: status, // textで渡す（RPC側がtext）
        p_cancel_reason: cancel_reason, // text
      }
    )

    if (rpcError) {
      console.error('[STATUS_RPC_ERROR]', rpcError)
      return NextResponse.json(
        { error: 'STATUS_UPDATE_FAILED' },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[SYSTEM_STATUS_ERROR]', err)
    return NextResponse.json(
      { error: 'SERVER_ERROR' },
      { status: 500 }
    )
  }
}
