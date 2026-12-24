import { UPGRADES } from '../src/game/data/upgrades'
import { buy, canBuy, costOf, levelOf } from '../src/game/economy'
import { createShift } from '../src/game/engine'
import { mulberry32, type Rng } from '../src/game/rng'
import { newSave } from '../src/game/save'
import { computeStats } from '../src/game/stats'
import type { SaveData, ShiftResult, ShiftStats, UpgradeDef, UpgradeId } from '../src/game/types'

const STEP = 1 / 30
const TAP_INTERVAL = 1 / 4
const AIM_OFFSET = 12
const TREE_SECONDS = 12
const MAX_MINUTES = 300
const MAX_SHIFT_SECONDS = 900
const REPORT_EVERY = 10
const EARLY_SHIFTS = 10
const SEEDS = [1, 2, 3]
const MILESTONES: UpgradeId[] = [
  'mediumBoxes',
  'largeBoxes',
  'candyCaneStripes',
  'helperElf',
  'reindeerReady',
  'loadTheSleigh',
]
const CANE_NODES = UPGRADES.filter((u) => u.currency === 'canes')
const CANE_LEVELS_TOTAL = CANE_NODES.reduce((sum, u) => sum + u.maxLevel, 0)

interface RunResult {
  seed: number
  won: boolean
  minutes: number
  shifts: number
  firstBought: Partial<Record<UpgradeId, number>>
  longestRun: number
  longestRunBeforeFinale: number
  reindeerRun: number
  sleighShifts: number
  earlyPurchases: number
  caneLevels: number
  averageShiftSeconds: number
  lateShiftSeconds: number
  longestShiftSeconds: number
}

const verbose = process.argv.includes('--verbose')

function playShift(stats: ShiftStats, rng: Rng, aim: Rng): ShiftResult {
  const shift = createShift(stats, rng)
  const { state } = shift
  let tapTimer = 0
  while (!state.over && state.time < MAX_SHIFT_SECONDS) {
    shift.step(STEP)
    tapTimer += STEP
    while (tapTimer >= TAP_INTERVAL && !state.over) {
      tapTimer -= TAP_INTERVAL
      let target = state.presents[0]
      for (const p of state.presents) {
        if (p.wrapNeeded - p.wrap < target.wrapNeeded - target.wrap) target = p
      }
      if (!target) continue
      const dx = (aim() * 2 - 1) * AIM_OFFSET
      const dy = (aim() * 2 - 1) * AIM_OFFSET
      shift.tap(target.x + dx, target.y + dy)
    }
  }
  return { cheer: state.cheer, canes: state.canes, wrapped: state.wrapped, seconds: state.time }
}

function cheapestBuyable(save: SaveData): UpgradeDef | undefined {
  const saving = levelOf(save.levels, 'reindeerReady') >= 1
  let best: UpgradeDef | undefined
  let bestCost = Infinity
  for (const def of UPGRADES) {
    if (saving && def.currency === 'cheer' && def.id !== 'loadTheSleigh') continue
    if (!canBuy(save, def.id)) continue
    const cost = costOf(def.id, levelOf(save.levels, def.id))
    if (cost < bestCost) {
      best = def
      bestCost = cost
    }
  }
  return best
}

function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length
}

function simulate(seed: number): RunResult {
  const rng = mulberry32(seed)
  const aim = mulberry32(seed + 7919)
  const firstBought: Partial<Record<UpgradeId, number>> = {}
  const shiftSeconds: number[] = []
  const shiftCheer: number[] = []
  let save = newSave()
  let seconds = 0
  let shifts = 0
  let run = 0
  let longestRun = 0
  let longestRunBeforeFinale = 0
  let reindeerRun = 0
  let sleighShifts = 0
  let earlyPurchases = 0

  if (verbose) console.log(`seed ${seed}`)

  while (!save.won && seconds / 60 < MAX_MINUTES) {
    const result = playShift(computeStats(save.levels), rng, aim)
    shifts += 1
    seconds += result.seconds + TREE_SECONDS
    shiftSeconds.push(result.seconds)
    shiftCheer.push(result.cheer)
    save = { ...save, cheer: save.cheer + result.cheer, canes: save.canes + result.canes }

    const hadReindeer = levelOf(save.levels, 'reindeerReady') >= 1
    if (hadReindeer) sleighShifts += 1
    let bought = 0
    for (let def = cheapestBuyable(save); def; def = cheapestBuyable(save)) {
      save = buy(save, def.id)
      bought += 1
      firstBought[def.id] ??= seconds / 60
    }
    if (levelOf(save.levels, 'loadTheSleigh') >= 1) save = { ...save, won: true }

    if (bought > 0) {
      if (shifts <= EARLY_SHIFTS) earlyPurchases += 1
      const gotReindeer = !hadReindeer && levelOf(save.levels, 'reindeerReady') >= 1
      if (gotReindeer) reindeerRun = run
      else if (!hadReindeer) longestRunBeforeFinale = Math.max(longestRunBeforeFinale, run)
      run = 0
    } else {
      run += 1
      longestRun = Math.max(longestRun, run)
    }

    if (verbose && shifts % REPORT_EVERY === 0) {
      const owned = UPGRADES.filter((u) => levelOf(save.levels, u.id) >= 1).length
      const cheer = average(shiftCheer.slice(-REPORT_EVERY))
      const length = average(shiftSeconds.slice(-REPORT_EVERY))
      console.log(
        `  shift ${shifts}: ${(seconds / 60).toFixed(1)} min, ${cheer.toFixed(0)} Cheer per shift, ` +
          `${owned}/${UPGRADES.length} nodes owned, ${length.toFixed(0)}s per shift`,
      )
    }
  }

  return {
    seed,
    won: save.won,
    minutes: seconds / 60,
    shifts,
    firstBought,
    longestRun,
    longestRunBeforeFinale,
    reindeerRun,
    sleighShifts,
    earlyPurchases,
    caneLevels: CANE_NODES.reduce((sum, u) => sum + levelOf(save.levels, u.id), 0),
    averageShiftSeconds: average(shiftSeconds),
    lateShiftSeconds: average(shiftSeconds.slice(-REPORT_EVERY)),
    longestShiftSeconds: Math.max(...shiftSeconds),
  }
}

function report(r: RunResult): void {
  const outcome = r.won ? 'won' : `stopped at the ${MAX_MINUTES} minute limit`
  const milestones = MILESTONES.map((id) => {
    const minute = r.firstBought[id]
    return `${id} ${minute === undefined ? 'never' : minute.toFixed(1)}`
  }).join(', ')
  console.log(`seed ${r.seed}: ${r.minutes.toFixed(1)} minutes, ${r.shifts} shifts, ${outcome}`)
  console.log(`  first bought at minute: ${milestones}`)
  console.log(
    `  longest run of shifts with nothing bought: ${r.longestRun} ` +
      `(${r.longestRunBeforeFinale} before the final save-ups, ${r.reindeerRun} saving for reindeerReady, ` +
      `${r.sleighShifts} shifts from reindeerReady to loadTheSleigh)`,
  )
  console.log(
    `  bought something after ${r.earlyPurchases} of the first ${EARLY_SHIFTS} shifts, ` +
      `Candy Cane node levels ${r.caneLevels}/${CANE_LEVELS_TOTAL}`,
  )
  console.log(
    `  shift length: ${r.averageShiftSeconds.toFixed(0)}s average, ` +
      `${r.lateShiftSeconds.toFixed(0)}s over the last ${REPORT_EVERY}, ${r.longestShiftSeconds.toFixed(0)}s longest`,
  )
}

const results = SEEDS.map(simulate)
for (const r of results) report(r)
console.log(`average: ${average(results.map((r) => r.minutes)).toFixed(1)} minutes across ${results.length} seeds`)
