import { BASE_STATS } from './data/baseStats'
import { UPGRADE_BY_ID } from './data/upgrades'
import type { Levels, ShiftStats, UpgradeId } from './types'

const SECOND_WIND = [0, 0.25, 0.5]
const SPILL = [0, 0.2, 0.35, 0.5]
const ECHO = [0, 0.3, 0.5, 0.7]
const RIBBON = [0, 0.03, 0.05, 0.07, 0.09]

function pick(table: number[], level: number): number {
  return table[Math.min(level, table.length - 1)]
}

export function computeStats(levels: Levels): ShiftStats {
  const lv = (id: UpgradeId): number => {
    const stored = Math.floor(levels[id] ?? 0)
    if (!Number.isFinite(stored) || stored <= 0) return 0
    return Math.min(stored, UPGRADE_BY_ID[id].maxLevel)
  }

  return {
    wrapPower: (1 + lv('sharperScissors')) * (1 + 0.2 * lv('stickyTape')),
    zoneSize: 70 * (1 + 0.12 * lv('widerTable') + 0.2 * lv('longArms')),
    maxEnergy: 100 + 20 * lv('biggerMug'),
    drainPerSec: BASE_STATS.drainPerSec * (1 - 0.08 * lv('marshmallows')),
    tapCost: 1 - 0.15 * lv('lightTouch'),
    spawnInterval: BASE_STATS.spawnInterval * 0.9 ** lv('fasterConveyor'),
    fieldCap: BASE_STATS.fieldCap * (1 + 0.1 * lv('biggerFloor')),
    critChance: 0.05 * lv('perfectFold'),
    critMult: 2 + 0.5 * lv('crispCorners'),
    doubleChance: 0.08 * lv('doubleTap'),
    spillFraction: pick(SPILL, lv('paperSpill')),
    spillMargin: 30,
    echoFraction: pick(ECHO, lv('echoWrap')),
    energyOnWrap: 0.5 * lv('sugarRush'),
    secondWindFraction: pick(SECOND_WIND, lv('secondWind')),
    cheerMult: 1 + 0.15 * lv('giftTags'),
    bulkPerPresent: lv('bulkOrder') > 0 ? 0.01 : 0,
    bulkCap: 0.2 * lv('bulkOrder'),
    caneChance: 0.02 * lv('candyCaneStripes'),
    kindWeights: {
      small: 10,
      medium: lv('mediumBoxes') ? 6 : 0,
      large: lv('largeBoxes') ? 3 : 0,
      golden: 0.3 * lv('goldenPresents'),
      cocoa: lv('cocoaPresents') ? 0.6 : 0,
      awkward: lv('awkwardGifts') ? 0.4 : 0,
    },
    helperCount: lv('helperElf'),
    helperInterval: 2 * 0.88 ** lv('quickHands'),
    helperPowerFraction: 0.5 + 0.2 * lv('strongHelpers'),
    ribbonFraction: pick(RIBBON, lv('ribbonBurst')),
    ribbonRadius: 90 * (1 + 0.25 * lv('chainRibbons')),
    startPresents: 3 * lv('nightShift'),
    rushSeconds: BASE_STATS.rushSeconds,
    chaosRamp: BASE_STATS.chaosRamp,
    drainExponent: BASE_STATS.drainExponent,
  }
}
