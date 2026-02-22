import DtrTable from './DtrTable'
import DtrForm from './DtrForm'
import { createClient } from '@/lib/supabase/server'

export default async function DtrPage() {
  const supabase = createClient()

  const { data } = await supabase
    .from('shop_dtr_overrides')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <>
      <h1>DTR 管理</h1>
      <DtrTable rows={data ?? []} />
      <DtrForm />
    </>
  )
}
