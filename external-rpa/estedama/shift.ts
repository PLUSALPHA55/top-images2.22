import { chromium } from 'playwright'

export type EstedamaShiftPayload = {
  loginEmail: string
  loginPassword: string
  castId: string          // 例: "778725"
  date: string            // "YYYY-MM-DD"
  start: string | null    // "HH:mm" / null = 未出勤（触らない）
  end: string | null      // "HH:mm" / null = 未出勤（触らない）
}

/**
 * エステ魂：シフト反映（PoC安全版）
 *
 * ルール：
 * - start/end が null の日は「一切触らない」（最重要）
 * - 出勤日は必ず上書き
 * - 削除（退勤化）は今はやらない（将来追加）
 */
export async function syncEstedamaShift(payload: EstedamaShiftPayload) {
  const { loginEmail, loginPassword, castId, date, start, end } = payload

  // 🛡 未出勤日は絶対に触らない
  if (!start || !end) {
    console.log('[estedama] SKIP (off day)', { castId, date })
    return { ok: true, skipped: true as const }
  }

  const browser = await chromium.launch({
    headless: true, // PoCで目視したいなら false
  })

  const context = await browser.newContext()
  const page = await context.newPage()

  try {
    // 1) ログイン
    await page.goto('https://estama.jp/admin/', { waitUntil: 'domcontentloaded' })

    // ※ あなたのスクショに合わせて固定（id指定が一番安定）
    await page.fill('#inputMail', loginEmail)
    await page.fill('#inputPassword', loginPassword)

    // ログインボタン（type=submit 想定）
    await page.click('button[type="submit"]')

    // 管理画面へ
    await page.waitForURL('**/admin/**', { timeout: 15000 })

    // 2) キャスト別出勤表へ
    const scheduleUrl = `https://estama.jp/admin/schedule/${castId}/`
    await page.goto(scheduleUrl, { waitUntil: 'domcontentloaded' })

    // 3) 対象日の開始/終了 select を name で特定（最強に安定）
    const startSelector = `select[name="column[${date}][select][start]"]`
    const endSelector = `select[name="column[${date}][select][end]"]`

    // ページ構造が変わった/週が表示外などで存在しない場合は安全に失敗
    await page.waitForSelector(startSelector, { timeout: 10000 })
    await page.waitForSelector(endSelector, { timeout: 10000 })

    // 4) 上書き（既存値があっても必ず selectOption で上書き）
    await page.selectOption(startSelector, start)
    await page.selectOption(endSelector, end)

    // 5) 保存（id指定で安定）
    await page.click('#sendWorkSchedule')

    // 6) 軽く待つ（PoCではこれで十分）
    await page.waitForTimeout(1500)

    console.log('[estedama] SUCCESS', { castId, date, start, end })
    return { ok: true as const }
  } catch (e) {
    console.error('[estedama] FAILED', e)
    return { ok: false as const, error: String(e) }
  } finally {
    await browser.close()
  }
}
