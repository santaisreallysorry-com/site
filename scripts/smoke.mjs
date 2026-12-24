import { LANDSCAPE, PORTRAIT, hintVisible, open, playShift, skipIntro } from './smoke-lib.mjs'

const url = process.argv[2] ?? 'http://127.0.0.1:5199/2026/'
const { page, problems, shot, finish } = await open('new-game', PORTRAIT)
const result = {}

await page.goto(url)
await page.evaluate(() => localStorage.clear())
await page.reload()
await page.waitForTimeout(600)
result.hintShownInPortrait = await hintVisible(page)
await shot('01-portrait-hint')

await page.setViewportSize(LANDSCAPE)
await page.waitForTimeout(600)
result.hintGoneInLandscape = !(await hintVisible(page))
await shot('02-intro')
result.introShown = await skipIntro(page)
await shot('02-title')

await page.getByRole('button', { name: /start|continue/i }).first().tap()
await page.waitForTimeout(1500)
await shot('03-shift')
result.taps = await playShift(page)
await page.waitForTimeout(600)
await shot('04-summary')
result.summaryText = await page.locator('body').innerText()

await page.getByRole('button', { name: /tree/i }).first().tap()
await page.waitForTimeout(600)
await shot('05-tree')
await page.getByRole('button', { name: /scissors/i }).first().tap()
await page.waitForTimeout(600)
await shot('06-node-selected')
const buy = page.getByRole('button', { name: /buy/i }).first()
result.buyEnabled = (await buy.count()) ? await buy.isEnabled() : false
if (result.buyEnabled) await buy.tap()
await page.waitForTimeout(800)
await shot('07-after-buy')

const saveBefore = await page.evaluate(() => localStorage.getItem('tinsel-rush-save'))
await page.reload()
await page.waitForTimeout(600)
await shot('08-title-after-reload')
result.save = saveBefore
result.savePersisted = saveBefore === (await page.evaluate(() => localStorage.getItem('tinsel-rush-save')))

await page.getByRole('button', { name: /start|continue/i }).first().tap()
result.secondShiftTaps = await playShift(page)
await page.waitForTimeout(800)
await shot('09-second-summary')

result.problems = problems
result.video = await finish()
console.log(JSON.stringify(result, null, 2))
