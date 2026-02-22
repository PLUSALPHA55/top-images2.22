// middleware.ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * matcher ルール（凍結前提）
 * - _next / api / favicon は除外
 * - それ以外はすべて middleware 対象
 *
 * ⚠️ 重要：
 * /api は matcher で除外しているが、
 * 念のため middleware 本体でも二重ガードする
 */
export const config = {
  matcher: ['/((?!_next|api|favicon.ico).*)'],
}

export default function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const host = req.headers.get('host') ?? ''

  /* =====================================================
   * 🛑 0) API は絶対に middleware を通さない（最重要）
   * ===================================================== */
  if (pathname.startsWith('/api')) {
    return NextResponse.next()
  }

  /* =====================================================
   * ✅ ① 姫デコ（キャスト専用ページ）は完全スルー
   * URL: /hime-deco/[token]
   * ===================================================== */
  if (pathname.startsWith('/hime-deco')) {
    return NextResponse.next()
  }

  /* =====================================================
   * ✅ ② 公開シフトページも完全スルー
   * URL: /shifts
   * ===================================================== */
  if (pathname.startsWith('/shifts')) {
    return NextResponse.next()
  }

  /* =====================================================
   * ✅ ③ localhost（開発環境）は一切制御しない
   * ===================================================== */
  if (host.startsWith('localhost')) {
    return NextResponse.next()
  }

  /* =====================================================
   * 🔒 ④ 本番用ドメイン制御（既存ロジック領域）
   *
   * 例：
   * - shop_code.shiftle.jp の判定
   * - 管理画面 /admin の制御
   * - 不正ドメインの 404 / redirect
   *
   * ⚠️ ここより上は「絶対に触らせない」
   * ⚠️ 既存ロジックはこの下にそのまま残す
   * ===================================================== */

  return NextResponse.next()
}
