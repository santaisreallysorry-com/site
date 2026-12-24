import { LANDSCAPE, PORTRAIT, aimedTap, hintVisible, open, shiftState } from './smoke-lib.mjs'

const url = process.argv[2] ?? 'http://127.0.0.1:5199/2026/'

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

const { page, problems, shot, finish } = await open('late-game')
const result = {}

const tapFor = async (seconds) => {
  const until = Date.now() + seconds * 1000
  while (Date.now() < until) {
    await aimedTap(page)
    await page.waitForTimeout(200)
  }
}

await page.goto(url)
await page.evaluate((s) => localStorage.setItem('tinsel-rush-save', JSON.stringify(s)), save)
await page.reload()
await page.waitForTimeout(600)
await shot('01-title-progress')

await page.getByRole('button', { name: /continue|start/i }).first().tap()
await page.locator('canvas').waitFor()
await tapFor(4)
await shot('02-shift-early')
await tapFor(20)
await shot('03-shift-rush')

await page.setViewportSize(PORTRAIT)
await page.waitForTimeout(600)
const pausedAt = await shiftState(page)
await page.waitForTimeout(1500)
const pausedLater = await shiftState(page)
result.portraitMidShift = {
  hintShown: await hintVisible(page),
  paused: pausedAt && pausedLater ? pausedLater.time === pausedAt.time : null,
}
await shot('04-portrait-hint-mid-shift')
await page.getByRole('button', { name: /play anyway/i }).tap()
await page.waitForTimeout(500)
const box = await page.locator('canvas').boundingBox()
result.portraitCanvasFits = box.x >= 0 && box.y >= 0 && box.x + box.width <= 390 && box.y + box.height <= 844
await tapFor(2)
await shot('05-portrait-playing')
await page.setViewportSize(LANDSCAPE)
await page.waitForTimeout(500)
await tapFor(3)
result.shiftAfterRotations = await shiftState(page)

await page.reload()
await page.waitForTimeout(600)
await page.getByRole('button', { name: /tree/i }).first().tap()
await page.waitForTimeout(600)
await shot('06-tree-centre')

const drag = async (dx, dy) => {
  await page.mouse.move(280, 195)
  await page.mouse.down()
  await page.mouse.move(280 + dx / 2, 195 + dy / 2, { steps: 5 })
  await page.mouse.move(280 + dx, 195 + dy, { steps: 5 })
  await page.mouse.up()
  await page.waitForTimeout(400)
}
await drag(-200, 0)
await drag(-200, 0)
await drag(-200, 0)
await shot('07-tree-right')
await drag(200, 0)
await drag(200, 0)
await drag(200, 0)

const sleigh = page.getByRole('button', { name: /load the sleigh/i }).first()
for (let i = 0; i < 6; i++) {
  const b = await sleigh.boundingBox()
  if (b && b.y >= 10 && b.y + b.height <= 380) break
  await drag(0, 110)
}
await shot('08-tree-top')
await sleigh.tap()
await page.waitForTimeout(600)
await shot('09-sleigh-selected')
await page.getByRole('button', { name: /buy/i }).first().tap()
await page.waitForTimeout(1500)
await shot('10-win')
result.winText = (await page.locator('body').innerText()).slice(0, 200)
result.wonSaved = await page.evaluate(() => JSON.parse(localStorage.getItem('tinsel-rush-save')).won)

await page.getByRole('button', { name: /keep playing/i }).first().tap()
await page.waitForTimeout(800)
result.afterKeepPlaying = (await page.locator('body').innerText()).slice(0, 60)

await page.reload()
await page.waitForTimeout(600)
await shot('11-title-won')
await page.locator('button').filter({ hasText: /⚙|settings/i }).first().tap().catch(async () => {
  await page.getByRole('button', { name: /settings|gear/i }).first().tap()
})
await page.waitForTimeout(600)
await shot('12-settings')
await page.getByRole('button', { name: /reset/i }).first().tap()
await page.waitForTimeout(600)
await shot('13-reset-confirm')
await page.getByRole('button', { name: /reset|confirm|sure|yes/i }).first().tap()
await page.waitForTimeout(800)
await shot('14-after-reset')
result.saveAfterReset = await page.evaluate(() => localStorage.getItem('tinsel-rush-save'))

result.problems = problems
result.video = await finish()
console.log(JSON.stringify(result, null, 2))
