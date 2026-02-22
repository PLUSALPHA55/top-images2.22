import { redirect } from 'next/navigation'

export default function SettingsIndexPage() {
  // /admin/settings に来たら system に飛ばす
  redirect('/admin/settings/system')
}
