import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { executeExternalJob } from '@/lib/external-media'

export async function POST(req: Request) {
  const supabase = createClient()
  const body = await req.json()

  const { job_id } = body

  const { data: job } = await supabase
    .from('external_sync_jobs')
    .select('*')
    .eq('id', job_id)
    .single()

  if (!job) {
    return NextResponse.json({ error: 'job not found' }, { status: 404 })
  }

  try {
    /**
     * ★ diary / shift をここで自動判定
     * APIは「何の処理か」を一切知らない
     */
    await executeExternalJob(job)

    await supabase
      .from('external_sync_jobs')
      .update({ status: 'done' })
      .eq('id', job.id)

    await supabase.from('external_sync_logs').insert({
      job_id: job.id,
      status: 'success',
    })
  } catch (e: unknown) {
    await supabase
      .from('external_sync_jobs')
      .update({ status: 'failed' })
      .eq('id', job.id)

    await supabase.from('external_sync_logs').insert({
      job_id: job.id,
      status: 'failed',
      error_message: String(e),
    })
  }

  return NextResponse.json({ ok: true })
}
