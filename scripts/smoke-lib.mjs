import { chromium } from 'playwright'
import { mkdirSync, rmSync } from 'node:fs'

export const LANDSCAPE = { width: 844, height: 390 }
export const PORTRAIT = { width: 390, height: 844 }
export const FIELD = { w: 600, h: 340 }

const VIDS = 'ignore/playwright/vids'
const SHOTS = 'ignore/playwright/shots'

export async function open(name, viewport = LANDSCAPE) {
  mkdirSync(VIDS, { recursive: true })
  mkdirSync(SHOTS, { recursive: true })
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    recordVideo: { dir: VIDS, size: LANDSCAPE },
  })
  const page = await context.newPage()
  const problems = []
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`)
  })
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))

  const shot = (label) => page.screenshot({ path: `${SHOTS}/${name}-${label}.png` })

  const finish = async () => {
    const video = page.video()
    await context.close()
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const target = `${VIDS}/${name}-${stamp}.webm`
    if (video) {
      const original = await video.path()
      await video.saveAs(target)
      rmSync(original, { force: true })
    }
    await browser.close()
    return target
  }

  return { page, problems, shot, finish }
}

export async function aimedTap(page) {
  const point = await page.evaluate((field) => {
    const shift = window.__shift
    const canvas = document.querySelector('canvas')
    if (!shift || !canvas || shift.state.over) return null
    const rect = canvas.getBoundingClientRect()
    const presents = shift.state.presents
    const target = presents.length
      ? presents.reduce((a, b) => (a.wrapNeeded - a.wrap <= b.wrapNeeded - b.wrap ? a : b))
      : { x: field.w / 2, y: field.h / 2 }
    return {
      x: rect.left + (target.x / field.w) * rect.width,
      y: rect.top + (target.y / field.h) * rect.height,
    }
  }, FIELD)
  if (!point) return false
  await page.touchscreen.tap(point.x, point.y).catch(() => {})
  return true
}

export async function playShift(page, { maxSeconds = 120, tapEveryMs = 220 } = {}) {
  await page.locator('canvas').waitFor()
  await page.waitForTimeout(300)
  const started = Date.now()
  let taps = 0
  while ((await page.locator('canvas').count()) && Date.now() - started < maxSeconds * 1000) {
    if (await aimedTap(page)) taps += 1
    await page.waitForTimeout(tapEveryMs)
  }
  return taps
}

export const shiftState = (page) =>
  page.evaluate(() => {
    const s = window.__shift?.state
    return s ? { time: s.time, energy: s.energy, over: s.over, presents: s.presents.length } : null
  })

export const hintVisible = (page) => page.getByText('Turn your phone sideways').isVisible()

export async function skipIntro(page) {
  const help = page.getByRole('button', { name: /help/i }).first()
  if (await help.count()) {
    await help.tap()
    await page.waitForTimeout(400)
    return true
  }
  return false
}
