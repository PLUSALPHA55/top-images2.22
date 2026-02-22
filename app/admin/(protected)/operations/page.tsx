import { adminSupabase } from '@/lib/supabase/admin'

type OperationLogRow = {
  id: string
  reservation_id: string | null
  shop_id: string | null
  operation_type: string
  actor_type: string
  change_reason: string | null
  created_at: string
}

export default async function AdminOperationsPage() {
  const { data, error } = await adminSupabase
    .from('operation_logs')
    .select(`
      id,
      reservation_id,
      shop_id,
      operation_type,
      actor_type,
      change_reason,
      created_at
    `)
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) {
    console.error('[admin/operations]', error)
    return (
      <div className="p-4 text-sm text-red-600">
        操作ログの取得に失敗しました
      </div>
    )
  }

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-lg font-semibold">運営操作ログ</h1>

      {!data || data.length === 0 ? (
        <div className="text-sm text-gray-500">
          操作ログはまだありません
        </div>
      ) : (
        <div className="overflow-x-auto rounded border">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-3 py-2 text-left">日時</th>
                <th className="px-3 py-2 text-left">操作</th>
                <th className="px-3 py-2 text-left">操作者</th>
                <th className="px-3 py-2 text-left">予約ID</th>
                <th className="px-3 py-2 text-left">理由</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((log: OperationLogRow) => (
                <tr key={log.id}>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>

                  <td className="px-3 py-2">
                    {log.operation_type === 'confirm' && '予約確定'}
                    {log.operation_type === 'cancel' && '予約キャンセル'}
                    {log.operation_type === 'update_status' &&
                      'ステータス変更'}
                  </td>

                  <td className="px-3 py-2">
                    {log.actor_type}
                  </td>

                  <td className="px-3 py-2 text-xs text-gray-600">
                    {log.reservation_id ?? '-'}
                  </td>

                  <td className="px-3 py-2 text-xs text-gray-700">
                    {log.change_reason ?? '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
