import { mkdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from 'playwright'
import { createServer } from 'vite'
import { UPGRADES } from '../src/game/data/upgrades'
import { levelOf } from '../src/game/economy'
import { FIELD_H, FIELD_W } from '../src/game/engine'
import { formatNumber } from '../src/game/format'
import { newSave, SAVE_KEY } from '../src/game/save'
import type { SaveData, Shift, UpgradeId } from '../src/game/types'
import { cheapestBuyable } from './simulate'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const VIDS = 'ignore/playwright/vids'
const SHOTS = 'ignore/playwright/shots'
const VITE_CACHE = 'ignore/playwright/scratch/sim-full-vite'
const NAME = 'full-game'
const VIEWPORT = { width: 844, height: 390 }
const PORT = 5210
const DEFAULT_SPEED = 12
const DEFAULT_TAPS_PER_SECOND = 4
const AIM_OFFSET = 12
const MAX_SHIFTS = 400
const MAX_REAL_MINUTES = 40
const REPORT_EVERY = 10
const SHOT_EVERY = 20
const SHOT_AT_SECONDS = 5
const HOLD_MS = 3000
const ACTION_TIMEOUT_MS = 10000
const CHECK_PAGE_TIMEOUT_MS = 5000
const NODE_MARGIN = 48
const DRAG_INSET = 24
const DRAG_STEPS = 6
const DRAG_ATTEMPTS = 6
const CHECK_SKIPPED = 'check skipped: not found'
const TSX_NAME_HELPER = 'globalThis.__name ??= (fn) => fn'

interface BotOptions {
  speed: number
  tapInterval: number
  fieldW: number
  fieldH: number
  aimOffset: number
}

interface Outcome {
  shifts: number
  wrapMinutes: number
  check: string
  checkFailed: boolean
}

interface SaveRead {
  raw: string | null
  save: SaveData
}

type BotWindow = Window & { __shift?: Shift; __speed?: number }

function readFlag(name: string, fallback: number): number {
  const prefix = `--${name}=`
  const arg = process.argv.find((a) => a.startsWith(prefix))
  if (!arg) return fallback
  const value = Number(arg.slice(prefix.length))
  if (!Number.isFinite(value) || value <= 0) {
    console.error(`Ignoring ${arg}, using ${fallback}`)
    return fallback
  }
  return value
}

function installBot(options: BotOptions): void {
  const win = window as BotWindow
  win.__speed = options.speed
  let current: Shift | undefined
  let nextTap = 0

  const frame = () => {
    requestAnimationFrame(frame)
    const shift = win.__shift
    const canvas = document.querySelector('canvas')
    if (!shift || !canvas) return
    if (shift !== current) {
      current = shift
      nextTap = 0
    }
    const state = shift.state
    while (!state.over && state.time >= nextTap) {
      nextTap += options.tapInterval
      let target = state.presents[0]
      for (const p of state.presents) {
        if (p.wrapNeeded - p.wrap < target.wrapNeeded - target.wrap) target = p
      }
      if (!target) continue
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const dx = (Math.random() * 2 - 1) * options.aimOffset
      const dy = (Math.random() * 2 - 1) * options.aimOffset
      const x = Math.min(options.fieldW - 1, Math.max(1, target.x + dx))
      const y = Math.min(options.fieldH - 1, Math.max(1, target.y + dy))
      canvas.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          composed: true,
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
          button: 0,
          buttons: 1,
          clientX: rect.left + (x / options.fieldW) * rect.width,
          clientY: rect.top + (y / options.fieldH) * rect.height,
        }),
      )
    }
  }
  requestAnimationFrame(frame)
}

async function readSave(page: Page): Promise<SaveRead> {
  const raw = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)
  return { raw, save: raw ? (JSON.parse(raw) as SaveData) : newSave() }
}

function measureNode(page: Page, id: UpgradeId) {
  return page.evaluate((nodeId) => {
    const map = document.querySelector('.tree-map')
    const node = document.querySelector(`[data-node="${nodeId}"]`)
    if (!map || !node) return null
    const m = map.getBoundingClientRect()
    const n = node.getBoundingClientRect()
    const onTop = document.elementFromPoint(n.left + n.width / 2, n.top + n.height / 2)
    return {
      clear: !!onTop && node.contains(onTop),
      x: n.left + n.width / 2,
      y: n.top + n.height / 2,
      left: m.left,
      top: m.top,
      right: m.right,
      bottom: m.bottom,
      selected: node.classList.contains('is-selected'),
    }
  }, id)
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

async function selectNode(page: Page, id: UpgradeId): Promise<void> {
  for (let attempt = 0; attempt < DRAG_ATTEMPTS; attempt++) {
    const at = await measureNode(page, id)
    if (!at) throw new Error(`Node ${id} is not on the tree`)
    if (at.selected) return
    const inView =
      at.clear &&
      at.x >= at.left + NODE_MARGIN &&
      at.x <= at.right - NODE_MARGIN &&
      at.y >= at.top + NODE_MARGIN &&
      at.y <= at.bottom - NODE_MARGIN
    if (inView) {
      await page.touchscreen.tap(at.x, at.y)
      const selected = await page
        .locator(`.is-selected[data-node="${id}"]`)
        .waitFor({ timeout: 1500 })
        .then(() => true)
        .catch(() => false)
      if (selected) return
      continue
    }
    const centreX = (at.left + at.right) / 2
    const centreY = (at.top + at.bottom) / 2
    const reachX = at.right - at.left - DRAG_INSET * 2
    const reachY = at.bottom - at.top - DRAG_INSET * 2
    const dx = clamp(centreX - at.x, -reachX, reachX)
    const dy = clamp(centreY - at.y, -reachY, reachY)
    await page.mouse.move(centreX - dx / 2, centreY - dy / 2)
    await page.mouse.down()
    await page.mouse.move(centreX + dx / 2, centreY + dy / 2, { steps: DRAG_STEPS })
    await page.mouse.up()
  }
  throw new Error(`Could not bring ${id} into view`)
}

async function buyEverything(page: Page): Promise<SaveData> {
  let current = await readSave(page)
  for (let def = cheapestBuyable(current.save); def; def = cheapestBuyable(current.save)) {
    const level = levelOf(current.save.levels, def.id)
    await selectNode(page, def.id)
    await page.getByRole('button', { name: /^Buy/ }).tap()
    await page.waitForFunction(
      ([key, before]) => localStorage.getItem(key) !== before,
      [SAVE_KEY, current.raw] as const,
    )
    current = await readSave(page)
    if (levelOf(current.save.levels, def.id) !== level + 1) {
      throw new Error(`Buying ${def.name} did not change the save`)
    }
    if (def.id === 'loadTheSleigh') break
  }
  return current.save
}

async function runCheck(page: Page, siteRoot: string): Promise<{ text: string; failed: boolean }> {
  const skipped = { text: CHECK_SKIPPED, failed: false }
  const winScore = page.locator('[data-testid="win-score"]')
  const winCode = page.locator('[data-testid="win-code"]')
  if ((await winScore.count()) === 0 || (await winCode.count()) === 0) return skipped
  const score = (await winScore.innerText()).trim()
  const code = (await winCode.innerText()).trim()

  await page.goto(new URL('check/', siteRoot).href)
  const scoreInput = page.locator('#check-score')
  const codeInput = page.locator('#check-code')
  try {
    await scoreInput.waitFor({ timeout: CHECK_PAGE_TIMEOUT_MS })
    await codeInput.waitFor({ timeout: CHECK_PAGE_TIMEOUT_MS })
  } catch {
    return skipped
  }
  await scoreInput.fill(score)
  await codeInput.fill(code)
  await page.getByRole('button', { name: 'Check', exact: true }).tap()
  const result = page.locator('[data-testid="check-result"]')
  await result.waitFor()
  await result.scrollIntoViewIfNeeded()
  const status = (await result.getAttribute('data-status')) ?? 'missing'
  const words = (await result.innerText()).replace(/\s+/g, ' ').trim()
  await page.screenshot({ path: join(ROOT, SHOTS, `${NAME}-check.png`) })
  await page.waitForTimeout(HOLD_MS)
  return { text: `${status} (score ${score}, code ${code}): ${words}`, failed: status !== 'legit' }
}

async function play(page: Page, siteRoot: string, started: number): Promise<Outcome> {
  const shot = (label: string) => page.screenshot({ path: join(ROOT, SHOTS, `${NAME}-${label}.png`) })
  const realMinutes = () => (Date.now() - started) / 60000

  await page.goto(siteRoot)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  const help = page.getByRole('button', { name: /help/i }).first()
  if (await help.count()) await help.tap()
  await page.getByRole('button', { name: 'Start', exact: true }).tap()

  for (let shifts = 1; shifts <= MAX_SHIFTS; shifts++) {
    if (shifts === 1 || shifts % SHOT_EVERY === 0) {
      await page.waitForFunction(
        (seconds) => {
          const state = (window as BotWindow).__shift?.state
          return !document.querySelector('canvas') || (!!state && !state.over && state.time >= seconds)
        },
        SHOT_AT_SECONDS,
        { timeout: 0 },
      )
      await shot(`shift-${String(shifts).padStart(3, '0')}`)
    }
    await page.getByRole('button', { name: 'Tech Tree', exact: true }).tap({ timeout: 0 })
    await page.locator('.tree-screen').waitFor()
    const save = await buyEverything(page)
    if (shifts === 1 || shifts % SHOT_EVERY === 0) await shot(`tree-${String(shifts).padStart(3, '0')}`)

    if (levelOf(save.levels, 'loadTheSleigh') >= 1) {
      await page.locator('.tree-screen').waitFor({ state: 'detached' })
      await shot('win')
      await page.waitForTimeout(HOLD_MS)
      const check = await runCheck(page, siteRoot)
      return {
        shifts: save.stats.shifts,
        wrapMinutes: save.stats.playSeconds / 60,
        check: check.text,
        checkFailed: check.failed,
      }
    }

    if (shifts % REPORT_EVERY === 0) {
      const owned = UPGRADES.filter((u) => levelOf(save.levels, u.id) >= 1).length
      console.log(
        `shift ${shifts}: ${realMinutes().toFixed(1)} real min, ${formatNumber(save.cheer)} Cheer, ` +
          `${formatNumber(save.canes)} Candy Canes, ${owned}/${UPGRADES.length} nodes owned`,
      )
    }
    await page.getByRole('button', { name: 'Start Shift', exact: true }).tap()
  }
  throw new Error(`Safety stop: ${MAX_SHIFTS} shifts without a win`)
}

async function main(): Promise<boolean> {
  const speed = readFlag('speed', DEFAULT_SPEED)
  const tapsPerSecond = readFlag('taps', DEFAULT_TAPS_PER_SECOND)
  const started = Date.now()
  const problems: string[] = []
  let outcome: Outcome | undefined
  let videoPath: string | undefined

  mkdirSync(join(ROOT, VIDS), { recursive: true })
  mkdirSync(join(ROOT, SHOTS), { recursive: true })
  console.log(`speed x${speed}, ${tapsPerSecond} taps a game-second`)

  const server = await createServer({
    root: ROOT,
    logLevel: 'error',
    cacheDir: join(ROOT, VITE_CACHE),
    server: { host: '127.0.0.1', port: PORT, hmr: false, watch: null },
  })
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined
  let stopTimer: NodeJS.Timeout | undefined

  try {
    await server.listen()
    const siteRoot = server.resolvedUrls?.local[0]
    if (!siteRoot) throw new Error('The Vite dev server did not report a local URL')

    browser = await chromium.launch()
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      recordVideo: { dir: join(ROOT, VIDS), size: VIEWPORT },
    })
    const page = await context.newPage()
    page.setDefaultTimeout(ACTION_TIMEOUT_MS)
    await page.addInitScript(TSX_NAME_HELPER)
    await page.addInitScript(installBot, {
      speed,
      tapInterval: 1 / tapsPerSecond,
      fieldW: FIELD_W,
      fieldH: FIELD_H,
      aimOffset: AIM_OFFSET,
    })

    const browserFailed = new Error('The browser reported an error')
    const stopped = new Promise<never>((_, reject) => {
      const fail = (problem: string) => {
        problems.push(problem)
        reject(browserFailed)
      }
      page.on('console', (m) => {
        if (m.type() === 'error') fail(`console error: ${m.text()}`)
      })
      page.on('pageerror', (e) => fail(`page error: ${e.message}`))
      stopTimer = setTimeout(
        () => reject(new Error(`Safety stop: ${MAX_REAL_MINUTES} real minutes without a win`)),
        MAX_REAL_MINUTES * 60000,
      )
    })
    stopped.catch(() => {})

    const run = play(page, siteRoot, started)
    run.catch(() => {})
    try {
      outcome = await Promise.race([run, stopped])
    } catch (error) {
      if (error !== browserFailed) problems.push(error instanceof Error ? error.message : String(error))
      await page.screenshot({ path: join(ROOT, SHOTS, `${NAME}-failure.png`) }).catch(() => {})
    }

    const video = page.video()
    await context.close()
    if (video) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
      videoPath = `${VIDS}/${NAME}-${stamp}.webm`
      const original = await video.path()
      await video.saveAs(join(ROOT, videoPath))
      rmSync(original, { force: true })
    }
  } catch (error) {
    problems.push(error instanceof Error ? error.message : String(error))
  } finally {
    clearTimeout(stopTimer)
    await browser?.close()
    await server.close()
  }

  const realMinutes = ((Date.now() - started) / 60000).toFixed(1)
  if (outcome) {
    console.log(`won in ${realMinutes} real minutes`)
    console.log(`shifts played: ${outcome.shifts}`)
    console.log(`game minutes of wrapping: ${outcome.wrapMinutes.toFixed(1)}`)
    console.log(outcome.check.startsWith('check') ? outcome.check : `check result: ${outcome.check}`)
    if (outcome.checkFailed) problems.push('The score check did not come back legit')
  } else {
    console.log(`stopped after ${realMinutes} real minutes without reaching the win screen`)
  }
  if (videoPath) {
    const megabytes = statSync(join(ROOT, videoPath)).size / 1e6
    console.log(`video: ${videoPath} (${megabytes.toFixed(1)} MB)`)
  }
  for (const problem of problems) console.error(`FAILED: ${problem}`)
  return problems.length === 0
}

process.exitCode = (await main()) ? 0 : 1
