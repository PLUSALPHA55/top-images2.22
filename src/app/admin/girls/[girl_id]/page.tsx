import GirlEditor from '@/components/admin/girls/GirlEditor'

type Props = {
  params: Promise<{
    girl_id: string
  }>
}

export default async function Page({ params }: Props) {
  const { girl_id } = await params

  // 画像(images)とプロフィール(profile)を最新状態で取得
  const [imagesRes, profileRes] = await Promise.all([
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/admin/girls/${girl_id}/images`, { cache: 'no-store' }),
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/admin/girls/${girl_id}`, { cache: 'no-store' })
  ])

  const initialImages = imagesRes.ok ? await imagesRes.json() : []
  const initialForm = profileRes.ok ? await profileRes.json() : {}

  return (
    <GirlEditor
      girlId={girl_id}
      initialImages={initialImages}
      initialForm={initialForm}
    />
  )
}