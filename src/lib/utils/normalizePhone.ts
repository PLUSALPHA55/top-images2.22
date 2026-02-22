export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null

  // ① 数字以外削除
  let normalized = phone.replace(/\D/g, '')

  // ② +81対応（国番号 → 0へ変換）
  if (normalized.startsWith('81')) {
    normalized = '0' + normalized.slice(2)
  }

  // ③ 長さチェック（日本携帯想定 10~11桁）
  if (normalized.length < 10 || normalized.length > 11) {
    return normalized // 無理に弾かない（固定電話対応考慮）
  }

  return normalized
}
