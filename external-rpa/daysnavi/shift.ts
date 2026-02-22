// external-rpa/daysnavi/shift.ts
import { chromium, Page } from 'playwright'
import { DaysnaviShiftPayload } from '../payloads'

/**
 * デイズナビ：シフト反映（安全版）
 * - 未出勤日は payload に来ない前提（Bで除外済み）
 * - 出勤日は必ず上書き
 */
export async function syncDaysnaviShift(payload: DaysnaviShiftPayload) {
  const {
    loginEmail,
    loginPassword,
    rid,
    girlNo,
    shifts,
  } = payload

  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext()
  const page = await context.newPage()

  try {
    // 1) ログイン
    await page.goto('https://www1.daysnavi.info/ad-shop/', { waitUntil: 'domcontentloaded' })
    await page.fill('input[name="email"]', loginEmail)
    await page.fill('input[name="password"]', loginPassword)
    await page.click('button[type="submit"]')
    await page.waitForURL('**/ad-shop/**', { timeout: 15000 })

    // 2) キャスト週次ページ（共通URL）
    const baseUrl =
      `https://www1.daysnavi.info/ad-shop/shop-girls-schedule-week.php?rid=${rid}`
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })

    // 3) 日ごとに反映（Bで正規化済みの日のみ）
    for (const shift of shifts) {
      await applyOneDay(page, {
        rid,
        girlNo,
        date: shift.date,
        start: shift.start,
        end: shift.end,
      })
    }
  } finally {
    await browser.close()
  }
}

type ApplyOneDayArgs = {
  rid: string
  girlNo: string
  date: string
  start: string
  end: string
}

/**
 * 1日分の上書き反映
 */
async function applyOneDay(page: Page, args: ApplyOneDayArgs) {
  const { rid, girlNo, date, start, end } = args

  // 日付 → デイズナビの day 値（YYYYMMDD）
  const day = date.replace(/-/g, '')

  // 各セルの「編集」トリガ（data属性）
  const openSelector =
    `a[data-href*="shop-girls-schedule-week.php"][data-href*="girl_no=${girlNo}"][data-href*="day=${day}"]`

  await page.waitForSelector(openSelector, { timeout: 10000 })
  await page.click(openSelector)

  // モーダル待機
  await page.waitForSelector('.modal-dialog', { timeout: 10000 })

  // 開始・終了（select）
  await selectTime(page, 'select[name="t1"]', start)
  await selectTime(page, 'select[name="t2"]', end)

  // 勤務状態：出勤
  await page.selectOption('select[name="work_status"]', { label: '出勤' })

  // 保存
  await page.click('button.btn.btn-success')

  // モーダルが閉じるのを待つ（二重送信防止）
  await page.waitForTimeout(500)
}

/**
 * HH:mm → デイズナビの select value（例: "20:00"）
 */
async function selectTime(page: Page, selector: string, time: string) {
  await page.waitForSelector(selector, { timeout: 5000 })
  await page.selectOption(selector, { label: time })
}
