// src/lib/dtr/buildDtrKey.ts

/**
 * DTR 条件入力（将来拡張前提）
 * ※ undefined は「条件に含めない」
 */
export type BuildDtrKeyInput = {
  weather?: 'sunny' | 'rain' | 'typhoon'
  area?: 'downtown' | 'suburb'
  user?: 'first' | 'repeat'
}

/**
 * DTR Key を安定生成する
 *
 * 例:
 *  buildDtrKey({ weather: 'rain', user: 'repeat' })
 *   → "weather:rain|user:repeat"
 *
 *  buildDtrKey({})
 *   → ""（＝ANY扱い）
 */
export function buildDtrKey(input: BuildDtrKeyInput): string {
  const parts: string[] = []

  if (input.weather) {
    parts.push(`weather:${input.weather}`)
  }

  if (input.area) {
    parts.push(`area:${input.area}`)
  }

  if (input.user) {
    parts.push(`user:${input.user}`)
  }

  return parts.join('|')
}
