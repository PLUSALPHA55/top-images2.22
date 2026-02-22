import { useState } from 'react'

export function useGirlSave() {
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')

  const save = async ({ 
    girlId, 
    form, 
    images, 
    options 
  }: { 
    girlId: string; 
    form: any; 
    images: any[]; 
    options: string[] 
  }) => {
    setStatus('saving')
    try {
      const res = await fetch('/api/admin/girls/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          girl_id: girlId, // API側の期待値に合わせる
          form,           // APIがここを payload で受けているなら payload: form に変更
          images,
          options
        })
      })

      if (!res.ok) throw new Error('保存に失敗しました')
      setStatus('idle')
      return true
    } catch (e) {
      console.error(e)
      setStatus('error')
      return false
    }
  }

  return { save, status }
}