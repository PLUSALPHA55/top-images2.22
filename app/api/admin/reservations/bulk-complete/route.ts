import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: Request) {
  const supabase = createClient()

  try {
    const { ids } = await req.json()

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'INVALID_IDS' }, { status: 400 })
    }

    // 1) 認証チェック（セッションの有効性確認）
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 })
    }

    // 2) 一括更新実行
    // RLSにより、ログインユーザーが編集権限を持たないIDは無視されるかエラーになります
    const { error } = await supabase
      .from('reservations')
      .update({ 
        status: 'completed',
        updated_at: new Date().toISOString()
      })
      .in('id', ids)

    if (error) {
      console.error('[BULK_COMPLETE_ERROR]:', error)
      return NextResponse.json(
        { error: 'UPDATE_FAILED', detail: error.message },
        { status: 500 }
      )
    }

    return NextResponse.json({ ok: true })

  } catch (err: any) {
    return NextResponse.json({ error: 'SERVER_ERROR', detail: err.message }, { status: 500 })
  }
}