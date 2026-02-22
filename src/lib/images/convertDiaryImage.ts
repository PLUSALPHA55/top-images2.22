// src/lib/images/convertDiaryImage.ts

/**
 * 写メ日記用 画像変換（仮）
 *
 * ⚠️ sharp は使わない（Edge / Vercel 非対応）
 * 本番の画像最適化は後フェーズで実装する
 */

export async function convertDiaryImage(
  buffer: Buffer
): Promise<Buffer> {
  // 今は何もしない（そのまま返す）
  return buffer
}
