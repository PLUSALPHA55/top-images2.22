// app/admin/(protected)/customers/[id]/page.tsx
import { createClient } from '@/lib/supabase/server'
import CustomerDetailClient from './CustomerDetailClient'

type PageProps = {
  params: { id: string }
}

export default async function Page({ params }: PageProps) {
  const supabase = await createClient()
  const { id } = params

  const { data } = await supabase
    .from('customers')
    .select(`
      *,
      reservations (
        id,
        start_at,
        end_at,
        status,
        total_price,
        customer_id,
        phone,
        name,
        girl:girls(name)
      )
    `)
    .eq('id', id)
    .single()

  if (!data) {
    return <div className="p-6">顧客が見つかりません</div>
  }

  return (
    <CustomerDetailClient
      customer={data}
      reservations={data.reservations ?? []}
    />
  )
}
