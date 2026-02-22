import { createClient } from '@/lib/supabase/server'

export default async function DebugUserPage() {
  const supabase = createClient()

  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div style={{ padding: 40 }}>
      <h1>Current Auth User</h1>
      <pre>{JSON.stringify(user?.id, null, 2)}</pre>
    </div>
  )
}
