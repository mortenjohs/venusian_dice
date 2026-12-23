// Plays through the page in headless Chromium and saves screenshots, for
// checking the UI without a browser at hand. Fails on page errors.
//
// Usage: npm run dev   (in another terminal)
//        npm run screenshots -- [url=http://localhost:5173/] [outDir=screenshots]
// Needs once: npx playwright install chromium

import { mkdirSync } from 'node:fs'
import { chromium, type Page } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5173/'
const outDir = process.argv[3] ?? 'screenshots'
mkdirSync(outDir, { recursive: true })

const errors: string[] = []
const browser = await chromium.launch()

async function open(viewport: { width: number; height: number }, storage: Record<string, unknown> = {}): Promise<Page> {
  const context = await browser.newContext({ viewport })
  await context.addInitScript((items) => {
    if (sessionStorage.getItem('seeded')) return
    localStorage.clear()
    for (const [k, v] of Object.entries(items)) localStorage.setItem(k, JSON.stringify(v))
    sessionStorage.setItem('seeded', '1')
  }, storage)
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(url)
  await page.waitForSelector('#btn-roll')
  return page
}

const shot = (page: Page, name: string) => page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true })

/** Waits until the person at the device can act (or the game is over), continuing after AI turns. */
async function waitForHuman(page: Page, shotAfterAi?: string): Promise<void> {
  for (;;) {
    const handle = await page.waitForFunction(() => {
        // (No helper functions in here: the bundler would wrap them in a helper the page doesn't have.)
        if (['btn-roll', 'btn-bank'].some((id) => !document.getElementById(id)!.hasAttribute('disabled')) || document.getElementById('btn-again')) return 'act'
        return document.getElementById('btn-continue')!.hasAttribute('hidden') ? null : 'continue'
      }, undefined, { timeout: 30_000 })
    if ((await handle.jsonValue()) === 'act') return
    if (shotAfterAi) await shot(page, shotAfterAi)
    shotAfterAi = undefined
    await page.click('#btn-continue')
  }
}

// Animations off: screenshots don't depend on snow, twinkles or dice in flight.
const fast = { 'venusian-dice/options': { theme: 'standard', aiSpeed: 'fast', animations: false } }

// Desktop: a human turn, then the AI's turn.
{
  const page = await open({ width: 1280, height: 900 }, fast)
  await shot(page, '01-start')
  await page.click('#btn-roll')
  await page.waitForTimeout(400)
  await shot(page, '02-rolled')
  const keep = page.locator('button.group').first()
  if (await keep.count()) {
    await keep.click()
    await shot(page, '03-kept')
  }
  if (await page.isEnabled('#btn-bank')) await page.click('#btn-bank')
  await waitForHuman(page, '04-ai-turn-done')
  await page.click('#btn-roll')
  await page.waitForTimeout(400)
  await shot(page, '04b-rolled-again')
  await page.click('#btn-new')
  await shot(page, '05-new-game-dialog')
  await page.keyboard.press('Escape')
  await page.click('#btn-rules')
  await shot(page, '06-rules')
}

// A finished game, Christmas theme: three AIs to a low target.
{
  const page = await open(
    { width: 1280, height: 900 },
    {
      'venusian-dice/options': { theme: 'christmas', aiSpeed: 'fast', animations: false },
      'venusian-dice/setup': { seats: [{ name: 'Zorg', kind: 'expert' }, { name: 'Blip', kind: 'easy' }, { name: 'Vexa', kind: 'medium' }], targetScore: 8 },
    },
  )
  await page.waitForSelector('#dlg-results[open]', { timeout: 60_000 })
  await shot(page, '07-christmas-results')
  await page.locator('table.stats').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${outDir}/07a-christmas-results-stats.png` })
  await page.click('#dlg-results button[value="close"]')
  await shot(page, '07b-christmas-game-over')
}

// Mobile: the results of a short game between two AIs.
{
  const page = await open(
    { width: 390, height: 844 },
    { ...fast, 'venusian-dice/setup': { seats: [{ name: 'Zorg', kind: 'hard' }, { name: 'Nyx', kind: 'easy' }], targetScore: 10 } },
  )
  await page.waitForSelector('#dlg-results[open]', { timeout: 60_000 })
  await page.screenshot({ path: `${outDir}/10-mobile-results.png` })
  await page.locator('table.stats').scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${outDir}/10a-mobile-results-stats.png` })
}

// Mobile, hot-seat with two humans: the hand-off screen.
{
  const page = await open(
    { width: 390, height: 844 },
    { ...fast, 'venusian-dice/setup': { seats: [{ name: 'Ada', kind: 'human' }, { name: 'Bo', kind: 'human' }], targetScore: 25 } },
  )
  await page.click('#btn-roll')
  await page.waitForTimeout(400)
  await shot(page, '08-mobile-rolled')
  await page.locator('button.group').first().click()
  await page.click('#btn-bank')
  await page.waitForTimeout(200)
  await page.screenshot({ path: `${outDir}/09-mobile-handoff.png` })
}

// First visit (nothing saved): the welcome, then tips on the first turn. Desktop and mobile.
for (const [viewport, prefix] of [[{ width: 1280, height: 900 }, '11'], [{ width: 390, height: 844 }, '12']] as const) {
  const page = await open(viewport)
  await page.waitForSelector('#dlg-welcome[open]')
  await shot(page, `${prefix}-welcome`)
  await page.click('#btn-welcome-next')
  await page.click('#btn-welcome-next')
  await shot(page, `${prefix}b-welcome-last`)
  await page.click('#btn-welcome-next')
  await page.waitForSelector('#tip:not([hidden])')
  await page.waitForTimeout(400)
  await shot(page, `${prefix}c-tip-roll`)
  await page.click('#btn-roll')
  await page.waitForSelector('#tip:not([hidden])', { timeout: 10_000 })
  await page.waitForTimeout(400)
  await shot(page, `${prefix}d-tip-after-roll`)
  await page.click('#tip .tip-got-it')
  await page.waitForTimeout(1000)
  await shot(page, `${prefix}e-tip-next`)
}

await browser.close()
if (errors.length) {
  console.error('Page errors:\n' + errors.join('\n'))
  process.exit(1)
}
console.log(`Screenshots in ${outDir}/`)
