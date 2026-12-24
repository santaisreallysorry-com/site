import { pathToFileURL } from 'node:url'
import { UPGRADES } from '../src/game/data/upgrades'
import { buy, canBuy, costOf, levelOf } from '../src/game/economy'
import { createShift } from '../src/game/engine'
import { mulberry32, type Rng } from '../src/game/rng'
import { newSave } from '../src/game/save'
import { computeStats } from '../src/game/stats'
import type { SaveData, ShiftResult, ShiftStats, UpgradeDef, UpgradeId } from '../src/game/types'

const STEP = 1 / 30
const DEFAULT_TAPS_PER_SECOND = 4
const AIM_OFFSET = 12
const TREE_SECONDS = 12
const MAX_MINUTES = 300
const MAX_SHIFT_SECONDS = 900
const REPORT_EVERY = 10
const EARLY_SHIFTS = 10
const OPENING_SECONDS = 5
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
const COCOA_NODES = UPGRADES.filter((u) => u.branch === 'cocoa')
const COCOA_LEVELS_TOTAL = COCOA_NODES.reduce((sum, u) => sum + u.maxLevel, 0)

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
  cocoaLevels: number
  sugarRush: number
  marshmallows: number
  firstShiftSeconds: number
  averageShiftSeconds: number
  lateShiftSeconds: number
  longestShiftSeconds: number
  lateFloor: number
  lateRush: number
  chaos: { early: StageChaos; middle: StageChaos; late: StageChaos }
  peakFloor: number
}

interface PlayedShift extends ShiftResult {
  floor: number
  rush: number
  openingFloor: number
  closingFloor: number
  peakFloor: number
}

interface StageChaos {
  shifts: number
  opening: number
  closing: number
}

function readTapsPerSecond(): number {
  const arg = process.argv.find((a) => a.startsWith('--taps='))
  if (!arg) return DEFAULT_TAPS_PER_SECOND
  const value = Number(arg.slice('--taps='.length))
  if (!Number.isFinite(value) || value <= 0) {
    console.error(`Ignoring ${arg}, using ${DEFAULT_TAPS_PER_SECOND} taps a second`)
    return DEFAULT_TAPS_PER_SECOND
  }
  return value
}

const verbose = process.argv.includes('--verbose')
const tapsPerSecond = readTapsPerSecond()
const tapInterval = 1 / tapsPerSecond

function playShift(stats: ShiftStats, rng: Rng, aim: Rng): PlayedShift {
  const shift = createShift(stats, rng)
  const { state } = shift
  const counts: number[] = []
  let tapTimer = 0
  let openingSteps = 0
  while (!state.over && state.time < MAX_SHIFT_SECONDS) {
    shift.step(STEP)
    counts.push(state.presents.length)
    if (state.time <= OPENING_SECONDS) openingSteps += 1
    tapTimer += STEP
    while (tapTimer >= tapInterval && !state.over) {
      tapTimer -= tapInterval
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
  return {
    cheer: state.cheer,
    canes: state.canes,
    wrapped: state.wrapped,
    seconds: state.time,
    floor: average(counts),
    rush: state.rush,
    openingFloor: average(counts.slice(0, openingSteps)),
    closingFloor: average(counts.slice(Math.floor((counts.length * 2) / 3))),
    peakFloor: Math.max(0, ...counts),
  }
}

export function cheapestBuyable(save: SaveData): UpgradeDef | undefined {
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

function stageChaos(played: PlayedShift[]): StageChaos {
  return {
    shifts: played.length,
    opening: average(played.map((p) => p.openingFloor)),
    closing: average(played.map((p) => p.closingFloor)),
  }
}

function simulate(seed: number): RunResult {
  const rng = mulberry32(seed)
  const aim = mulberry32(seed + 7919)
  const firstBought: Partial<Record<UpgradeId, number>> = {}
  const shiftSeconds: number[] = []
  const shiftCheer: number[] = []
  const shiftFloor: number[] = []
  const shiftRush: number[] = []
  const played: PlayedShift[] = []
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
    shiftFloor.push(result.floor)
    shiftRush.push(result.rush)
    played.push(result)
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
    cocoaLevels: COCOA_NODES.reduce((sum, u) => sum + levelOf(save.levels, u.id), 0),
    sugarRush: levelOf(save.levels, 'sugarRush'),
    marshmallows: levelOf(save.levels, 'marshmallows'),
    firstShiftSeconds: shiftSeconds[0] ?? 0,
    averageShiftSeconds: average(shiftSeconds),
    lateShiftSeconds: average(shiftSeconds.slice(-REPORT_EVERY)),
    longestShiftSeconds: Math.max(...shiftSeconds),
    lateFloor: average(shiftFloor.slice(-REPORT_EVERY)),
    lateRush: average(shiftRush.slice(-REPORT_EVERY)),
    chaos: {
      early: stageChaos(played.slice(0, EARLY_SHIFTS)),
      middle: stageChaos(played.slice(EARLY_SHIFTS, -REPORT_EVERY)),
      late: stageChaos(played.slice(-REPORT_EVERY)),
    },
    peakFloor: Math.max(0, ...played.map((p) => p.peakFloor)),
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
    `  Cocoa branch levels ${r.cocoaLevels}/${COCOA_LEVELS_TOTAL}, ` +
      `sugarRush ${r.sugarRush}, marshmallows ${r.marshmallows}`,
  )
  console.log(
    `  shift length: ${r.firstShiftSeconds.toFixed(1)}s first, ${r.averageShiftSeconds.toFixed(0)}s average, ` +
      `${r.lateShiftSeconds.toFixed(0)}s over the last ${REPORT_EVERY}, ${r.longestShiftSeconds.toFixed(0)}s longest`,
  )
  console.log(
    `  last ${REPORT_EVERY} shifts: ${r.lateFloor.toFixed(1)} presents on the floor on average, ` +
      `rush x${r.lateRush.toFixed(1)} at the end of a shift`,
  )
  const stage = (label: string, c: StageChaos) =>
    c.shifts === 0 ? `${label} n/a` : `${label} ${c.opening.toFixed(1)} then ${c.closing.toFixed(1)}`
  console.log(
    `  chaos, presents on the floor in the first ${OPENING_SECONDS}s then the final third of a shift: ` +
      `${stage(`shifts 1-${EARLY_SHIFTS}`, r.chaos.early)}, ${stage('middle', r.chaos.middle)}, ` +
      `${stage(`last ${REPORT_EVERY}`, r.chaos.late)}, peak ${r.peakFloor}`,
  )
}

function main(): void {
  console.log(`${tapsPerSecond} taps a second`)
  const results = SEEDS.map(simulate)
  for (const r of results) report(r)
  console.log(`average: ${average(results.map((r) => r.minutes)).toFixed(1)} minutes across ${results.length} seeds`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
