'use client'

import { useState } from 'react'

/**
 * 任意プロフィール項目（スクショ準拠）
 * 全て string | null
 */
export type GirlProfileExtrasDraft = {
  skill_comment: string | null        // 得意な施術
  favorite_food: string | null        // 好きな食べ物
  favorite_male_type: string | null   // 好きな男性のタイプ
  similar_talent: string | null       // 似ている芸能人
  holiday_activity: string | null     // 休日の過ごし方
  hobby: string | null                // 趣味・特技
  blog_url: string | null             // 外部ブログ
  twitter_url: string | null          // X（旧Twitter）
  instagram_url: string | null        // Instagram
}

const EMPTY: GirlProfileExtrasDraft = {
  skill_comment: null,
  favorite_food: null,
  favorite_male_type: null,
  similar_talent: null,
  holiday_activity: null,
  hobby: null,
  blog_url: null,
  twitter_url: null,
  instagram_url: null,
}

export function useGirlProfileExtras(initial?: Partial<GirlProfileExtrasDraft>) {
  const [draft, setDraft] = useState<GirlProfileExtrasDraft>({
    ...EMPTY,
    ...(initial ?? {}),
  })

  function set<K extends keyof GirlProfileExtrasDraft>(
    key: K,
    value: string
  ) {
    setDraft((prev) => ({
      ...prev,
      [key]: value.trim() === '' ? null : value,
    }))
  }

  /**
   * save API にそのまま渡す用
   * form に merge される前提
   */
  function getPayload(): GirlProfileExtrasDraft {
    return { ...draft }
  }

  return {
    draft,
    set,
    getPayload,
  }
}
