import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const url = process.argv[2] ?? 'http://127.0.0.1:5199/'
const out = process.argv[3] ?? 'smoke-shots'
mkdirSync(out, { recursive: true })

const maxed = {
  sharperScissors: 10, stickyTape: 5, perfectFold: 5, crispCorners: 4, doubleTap: 4, paperSpill: 3,
  widerTable: 6, echoWrap: 3, longArms: 4,
  biggerMug: 8, marshmallows: 6, lightTouch: 4, sugarRush: 5, secondWind: 2, cocoaPresents: 1,
  fasterConveyor: 8, biggerFloor: 5, giftTags: 10, mediumBoxes: 1, largeBoxes: 1, goldenPresents: 3,
  awkwardGifts: 1, candyCaneStripes: 5, bulkOrder: 5,
  helperElf: 3, quickHands: 5, strongHelpers: 5, ribbonBurst: 4, chainRibbons: 3, nightShift: 3,
  reindeerReady: 1,
}
const save = {
  version: 1, cheer: 1e9, canes: 1e6, levels: maxed, won: false,
  stats: { shifts: 120, wrapped: 9000, cheerEarned: 2e6, playSeconds: 4200 },
}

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
const result = {}

await page.goto(url)
await page.evaluate((s) => localStorage.setItem('tinsel-rush-save', JSON.stringify(s)), save)
await page.reload()
await page.waitForTimeout(300)
await shot('10-title-progress')

await page.getByRole('button', { name: /continue|start/i }).first().tap()
const canvas = page.locator('canvas')
await canvas.waitFor()
let box = await canvas.boundingBox()
for (let i = 0; i < 20; i++) {
  await page.touchscreen.tap(box.x + box.width * (0.2 + 0.6 * Math.random()), box.y + box.height * (0.2 + 0.6 * Math.random()))
  await page.waitForTimeout(120)
}
await shot('11-late-shift')

await page.setViewportSize({ width: 844, height: 390 })
await page.waitForTimeout(400)
box = await canvas.boundingBox()
const backing = await canvas.evaluate((c) => ({ w: c.width, h: c.height }))
result.landscape = { box, backing, fits: box.x >= 0 && box.y >= 0 && box.x + box.width <= 844 && box.y + box.height <= 390 }
await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
await page.waitForTimeout(60)
await shot('12-landscape-tap-centre')
await page.setViewportSize({ width: 390, height: 844 })
await page.waitForTimeout(300)

await page.reload()
await page.waitForTimeout(300)
await page.getByRole('button', { name: /tree/i }).first().tap()
await page.waitForTimeout(400)
await shot('13-tree-centre')

const drag = async (dx, dy) => {
  await page.mouse.move(195, 400)
  await page.mouse.down()
  await page.mouse.move(195 + dx / 2, 400 + dy / 2, { steps: 4 })
  await page.mouse.move(195 + dx, 400 + dy, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(250)
}
await drag(-250, 0)
await drag(-250, 0)
await shot('14-tree-right')
await drag(250, 0)
await drag(250, 0)
await drag(0, 260)
await shot('15-tree-top')

await page.getByRole('button', { name: /load the sleigh/i }).first().tap()
await page.waitForTimeout(300)
await shot('16-sleigh-panel')
await page.getByRole('button', { name: /buy/i }).first().tap()
await page.waitForTimeout(400)
await shot('17-win')
result.winText = (await page.locator('body').innerText()).slice(0, 300)
result.wonSaved = await page.evaluate(() => JSON.parse(localStorage.getItem('tinsel-rush-save')).won)

await page.getByRole('button', { name: /keep playing/i }).first().tap()
await page.waitForTimeout(300)
result.afterKeepPlaying = (await page.locator('body').innerText()).slice(0, 80)

await page.reload()
await page.waitForTimeout(300)
await shot('18-title-won')
await page.locator('button').filter({ hasText: /⚙|settings/i }).first().tap().catch(async () => {
  await page.getByRole('button', { name: /settings|gear/i }).first().tap()
})
await page.waitForTimeout(300)
await shot('19-settings')
const reset = page.getByRole('button', { name: /reset/i }).first()
await reset.tap()
await page.waitForTimeout(200)
await shot('20-reset-confirm')
await page.getByRole('button', { name: /reset|confirm|sure|yes/i }).first().tap()
await page.waitForTimeout(300)
await shot('21-after-reset')
result.saveAfterReset = await page.evaluate(() => localStorage.getItem('tinsel-rush-save'))
result.problems = problems

console.log(JSON.stringify(result, null, 2))
await browser.close()
