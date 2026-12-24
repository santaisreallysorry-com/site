import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const url = process.argv[2] ?? 'http://127.0.0.1:5199/'
const out = process.argv[3] ?? 'smoke-shots'
mkdirSync(out, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
})
const page = await context.newPage()
const problems = []
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`)
})
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))

const shot = (name) => page.screenshot({ path: `${out}/${name}.png` })

async function playShift(label) {
  const canvas = page.locator('canvas')
  await canvas.waitFor()
  await page.waitForTimeout(400)
  await shot(`${label}-start`)
  const box = await canvas.boundingBox()
  let n = 0
  while (await canvas.count()) {
    const x = box.x + box.width * (0.15 + 0.7 * Math.random())
    const y = box.y + box.height * (0.15 + 0.7 * Math.random())
    await page.touchscreen.tap(x, y).catch(() => {})
    await page.waitForTimeout(110)
    n += 1
    if (n === 25) await shot(`${label}-mid`)
    if (n > 3000) break
  }
  return n
}

await page.goto(url)
await page.evaluate(() => localStorage.clear())
await page.reload()
await page.waitForTimeout(300)
await shot('01-title')

await page.getByRole('button', { name: /start|continue|wrap/i }).first().tap()
const taps = await playShift('02-shift')
await page.waitForTimeout(300)
await shot('03-summary')
const summaryText = await page.locator('body').innerText()

await page.getByRole('button', { name: /tree/i }).first().tap()
await page.waitForTimeout(400)
await shot('04-tree')

const node = page.getByRole('button', { name: /scissors/i }).first()
await node.tap()
await page.waitForTimeout(300)
await shot('05-node-panel')
const buy = page.getByRole('button', { name: /buy/i }).first()
const buyEnabled = (await buy.count()) ? await buy.isEnabled() : false
if (buyEnabled) await buy.tap()
await page.waitForTimeout(300)
await shot('06-after-buy')

const saveBefore = await page.evaluate(() => localStorage.getItem('tinsel-rush-save'))
await page.reload()
await page.waitForTimeout(300)
await shot('07-title-after-reload')
const saveAfter = await page.evaluate(() => localStorage.getItem('tinsel-rush-save'))

console.log(JSON.stringify({ taps, summaryText, buyEnabled, saveBefore, savePersisted: saveBefore === saveAfter, problems }, null, 2))
await browser.close()
