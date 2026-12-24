export type Currency = 'cheer' | 'canes'
export type PresentKind = 'small' | 'medium' | 'large' | 'golden' | 'cocoa' | 'awkward'
export type Branch = 'root' | 'wrapping' | 'zone' | 'cocoa' | 'workshop' | 'helpers' | 'finale'

export type UpgradeId =
  | 'workshopKey'
  | 'sharperScissors'
  | 'stickyTape'
  | 'perfectFold'
  | 'crispCorners'
  | 'doubleTap'
  | 'paperSpill'
  | 'widerTable'
  | 'echoWrap'
  | 'longArms'
  | 'biggerMug'
  | 'marshmallows'
  | 'lightTouch'
  | 'sugarRush'
  | 'secondWind'
  | 'cocoaPresents'
  | 'fasterConveyor'
  | 'biggerFloor'
  | 'giftTags'
  | 'mediumBoxes'
  | 'largeBoxes'
  | 'goldenPresents'
  | 'awkwardGifts'
  | 'candyCaneStripes'
  | 'bulkOrder'
  | 'helperElf'
  | 'quickHands'
  | 'strongHelpers'
  | 'ribbonBurst'
  | 'chainRibbons'
  | 'nightShift'
  | 'reindeerReady'
  | 'loadTheSleigh'

export interface PresentDef {
  kind: PresentKind
  name: string
  wrapNeeded: number
  cheer: number
  energy: number
  size: number
  color: string
}

export interface UpgradeDef {
  id: UpgradeId
  name: string
  branch: Branch
  description: string
  maxLevel: number
  currency: Currency
  baseCost: number
  costGrowth: number
  requires: UpgradeId[]
  x: number
  y: number
}

export type Levels = Partial<Record<UpgradeId, number>>

export interface ShiftStats {
  wrapPower: number
  zoneSize: number
  maxEnergy: number
  drainPerSec: number
  tapCost: number
  spawnInterval: number
  fieldCap: number
  critChance: number
  critMult: number
  doubleChance: number
  spillFraction: number
  spillMargin: number
  echoFraction: number
  energyOnWrap: number
  secondWindFraction: number
  cheerMult: number
  bulkPerPresent: number
  bulkCap: number
  caneChance: number
  kindWeights: Record<PresentKind, number>
  helperCount: number
  helperInterval: number
  helperPowerFraction: number
  ribbonFraction: number
  ribbonRadius: number
  startPresents: number
  rushSeconds: number
  chaosRamp: number
  drainExponent: number
}

export interface Present {
  id: number
  kind: PresentKind
  x: number
  y: number
  vx: number
  vy: number
  size: number
  wrapNeeded: number
  wrap: number
  value: number
}

export interface Zone {
  x: number
  y: number
  size: number
}

export interface Effect {
  kind: 'burst' | 'crit' | 'pop' | 'text'
  x: number
  y: number
  size: number
  text: string
  age: number
  ttl: number
}

export interface ShiftState {
  time: number
  energy: number
  maxEnergy: number
  rush: number
  chaos: number
  presents: Present[]
  zone: Zone | null
  cheer: number
  canes: number
  wrapped: number
  over: boolean
  started: boolean
  secondWindUsed: boolean
  effects: Effect[]
}

export interface Shift {
  state: ShiftState
  step(dt: number): void
  tap(x: number, y: number): void
}

export interface WinRecord {
  shifts: number
  wrapped: number
  seconds: number
}

export interface SaveData {
  version: 1
  cheer: number
  canes: number
  levels: Levels
  won: boolean
  win?: WinRecord
  introSeen?: boolean
  stats: { shifts: number; wrapped: number; cheerEarned: number; playSeconds: number }
}

export interface ShiftResult {
  cheer: number
  canes: number
  wrapped: number
  seconds: number
}

export type Screen = 'intro' | 'title' | 'shift' | 'summary' | 'tree' | 'win'
