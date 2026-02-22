import { useState } from 'react'

export type GirlFormDraft = {
  name: string
  age: number | null
  comment: string | null
  height: number | null
  bust: number | null
  waist: number | null
  hip: number | null
  cup: string | null
  blood_type: string | null
  skill: string | null
  hobby: string | null
  favorite_food: string | null
  favorite_type: string | null
  lookalike: string | null
  holiday_activity: string | null
  blog_url: string | null
  x_id: string | null
  instagram_id: string | null
  hime_deco_enabled: boolean
  hime_deco_token: string | null
}

export function useGirlForm(initial: Partial<GirlFormDraft>) {
  const [form, setForm] = useState<GirlFormDraft>({
    name: '',
    age: null,
    comment: '',
    height: null,
    bust: null,
    waist: null,
    hip: null,
    cup: '',
    blood_type: '',
    skill: '',
    hobby: '',
    favorite_food: '',
    favorite_type: '',
    lookalike: '',
    holiday_activity: '',
    blog_url: '',
    x_id: '',
    instagram_id: '',
    hime_deco_enabled: false,
    hime_deco_token: null,
    ...initial
  })

  // ✅ keyof を使い、型安全に値を更新する
  const setField = <K extends keyof GirlFormDraft>(key: K, value: GirlFormDraft[K]) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  const setNumberField = (key: keyof GirlFormDraft, value: string) => {
    const num = value === '' ? null : parseInt(value, 10)
    setForm(prev => ({ ...prev, [key]: num }))
  }

  return { form, setField, setNumberField }
}