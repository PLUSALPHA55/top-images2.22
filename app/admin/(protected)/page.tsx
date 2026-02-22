import { redirect } from 'next/navigation'

export default function AdminIndexPage() {
  // 初期表示は予約一覧に統一
  redirect('/admin/reservations')
}
