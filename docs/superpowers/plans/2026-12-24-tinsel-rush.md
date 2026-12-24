# Tinsel Rush Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build phase 1 of Tinsel Rush, an original holiday incremental game with simple-shape graphics, playable on a phone from GitHub Pages.

**Architecture:** A plain TypeScript engine owns each shift and is drawn on a canvas. React renders the HUD, menus and tech tree. A Zustand store holds the save and the current screen. All balance numbers live in data files.

**Tech Stack:** Vite, React, TypeScript, Zustand, Vitest, GitHub Actions for Pages.

**Spec:** `docs/superpowers/specs/2026-12-24-tinsel-rush-design.md`

## Global Constraints

- Static site, no backend. Vite `base` is `./`.
- Phone first: portrait, touch, one-handed. Also works with a mouse.
- No code comments. README is a few lines.
- `src/game/` has no React or DOM code except `save.ts`.
- Field is a logical 360 × 560 area.
- Full playthrough takes 1 to 2 hours.
- Subagents do not run `git add` or `git commit`. The controller commits after each wave.
- Subagents edit only the files listed in their task.

## Review Focus

1. A corrupt or old save in local storage starts a new game instead of crashing (Task 5 test).
2. A long gap between frames, such as a locked phone, does not end the shift in one step: `step` clamps `dt` to 0.1 (Task 3 test).
3. Taps outside the field or several fingers at once clamp to the field and never produce `NaN` (Task 3 test).
4. Buying at max level or without enough currency changes nothing and never makes a currency negative (Task 2 test).
5. Rotating or resizing mid-shift rescales the canvas and taps still land where the finger is (Task 4 manual check, Task 8).

## Execution waves

- **Wave 0** (controller): Task 1.
- **Wave 1** (five parallel subagents): Tasks 2, 3, 4, 5, 6.
- **Wave 2** (controller, then one subagent): Task 7 integration check, Task 8 balance.
- **Wave 3** (controller): Task 9 phone check and deploy workflow check.

---

### Task 1: Scaffold and shared contract

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `src/main.tsx`, `src/index.css`
- Create: `src/game/types.ts`, `src/game/rng.ts`, `src/game/data/presents.ts`, `src/game/data/baseStats.ts`
- Create stubs with final signatures: `src/game/data/upgrades.ts`, `src/game/stats.ts`, `src/game/economy.ts`, `src/game/engine.ts`, `src/game/save.ts`, `src/render/renderer.ts`
- Create: `src/state/store.ts` (real), `src/App.tsx` (screen switch), stub screens in `src/ui/`
- Create: `.github/workflows/deploy.yml`, `README.md`

- [ ] **Step 1:** Scaffold Vite React TS in the repo root. Install `zustand`, and `vitest` as a dev dependency. Scripts: `dev`, `build` (`tsc -b && vite build`), `test` (`vitest run`), `sim` (`npx tsx scripts/simulate.ts`). Set `base: './'`.
- [ ] **Step 2:** `index.html` viewport: `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`. `index.css`: full-height dark background, `touch-action: none` and `user-select: none` on `body`, shared classes `.screen`, `.btn`, `.btn-primary`, CSS variables for colours.
- [ ] **Step 3:** Write `src/game/types.ts`:

```ts
export type Currency = 'cheer' | 'canes'
export type PresentKind = 'small' | 'medium' | 'large' | 'golden' | 'cocoa' | 'awkward'
export type Branch = 'root' | 'wrapping' | 'zone' | 'cocoa' | 'workshop' | 'helpers' | 'finale'

export type UpgradeId =
  | 'workshopKey'
  | 'sharperScissors' | 'stickyTape' | 'perfectFold' | 'crispCorners' | 'doubleTap' | 'paperSpill'
  | 'widerTable' | 'echoWrap' | 'longArms'
  | 'biggerMug' | 'marshmallows' | 'lightTouch' | 'sugarRush' | 'secondWind' | 'cocoaPresents'
  | 'fasterConveyor' | 'biggerFloor' | 'giftTags' | 'mediumBoxes' | 'largeBoxes' | 'goldenPresents'
  | 'awkwardGifts' | 'candyCaneStripes' | 'bulkOrder'
  | 'helperElf' | 'quickHands' | 'strongHelpers' | 'ribbonBurst' | 'chainRibbons' | 'nightShift'
  | 'reindeerReady' | 'loadTheSleigh'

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
}

export interface Zone { x: number; y: number; size: number }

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
  presents: Present[]
  zone: Zone | null
  cheer: number
  canes: number
  wrapped: number
  over: boolean
  secondWindUsed: boolean
  effects: Effect[]
}

export interface Shift {
  state: ShiftState
  step(dt: number): void
  tap(x: number, y: number): void
}

export interface SaveData {
  version: 1
  cheer: number
  canes: number
  levels: Levels
  won: boolean
  stats: { shifts: number; wrapped: number; cheerEarned: number; playSeconds: number }
}

export interface ShiftResult { cheer: number; canes: number; wrapped: number; seconds: number }
export type Screen = 'title' | 'shift' | 'summary' | 'tree' | 'win'
```

- [ ] **Step 4:** Write `rng.ts` (`export type Rng = () => number`, `export function mulberry32(seed: number): Rng`), `data/presents.ts` (`export const PRESENTS: Record<PresentKind, PresentDef>` with the spec table; sizes small 34, medium 44, large 58, golden 40, cocoa 36, awkward 70) and `data/baseStats.ts` (`export const BASE_STATS: ShiftStats` with the spec base values, `critMult: 2`, `spillMargin: 30`, `helperInterval: 2`, `helperPowerFraction: 0.5`, `ribbonRadius: 90`, `cheerMult: 1`, `kindWeights` of `small: 10` and the rest `0`, everything else `0`).
- [ ] **Step 5:** Write stubs that throw `new Error('not implemented')` with these signatures:

```ts
// data/upgrades.ts
export const UPGRADES: UpgradeDef[]
export const UPGRADE_BY_ID: Record<UpgradeId, UpgradeDef>
// stats.ts
export function computeStats(levels: Levels): ShiftStats
// economy.ts
export function levelOf(levels: Levels, id: UpgradeId): number
export function costOf(id: UpgradeId, level: number): number
export function isVisible(levels: Levels, id: UpgradeId): boolean
export function canBuy(save: SaveData, id: UpgradeId): boolean
export function buy(save: SaveData, id: UpgradeId): SaveData
// engine.ts
export const FIELD_W = 360
export const FIELD_H = 560
export function createShift(stats: ShiftStats, rng: Rng): Shift
// save.ts
export const SAVE_KEY = 'tinsel-rush-save'
export function newSave(): SaveData
export function loadSave(): SaveData
export function writeSave(save: SaveData): void
export function clearSave(): void
// render/renderer.ts
export function drawShift(ctx: CanvasRenderingContext2D, state: ShiftState, stats: ShiftStats, width: number, height: number): void
```

- [ ] **Step 6:** Write the real `state/store.ts`:

```ts
interface Store {
  save: SaveData
  screen: Screen
  lastResult: ShiftResult | null
  go(screen: Screen): void
  finishShift(result: ShiftResult): void
  buyUpgrade(id: UpgradeId): void
  resetGame(): void
}
export const useStore = create<Store>(...)
```

`finishShift` adds the result to currencies and lifetime stats, writes the save, sets `lastResult` and goes to `summary`. `buyUpgrade` calls `buy`, writes the save, and when `loadTheSleigh` becomes owned sets `won` and goes to `win`. `resetGame` clears the save and goes to `title`.

- [ ] **Step 7:** `App.tsx` switches on `screen` and renders `Title`, `ShiftScreen`, `Summary`, `TreeScreen`, `WinScreen`. Stub each screen as a component that returns its name.
- [ ] **Step 8:** `deploy.yml`: on push to `main`, `npm ci`, `npm test`, `npm run build`, upload `dist` with `actions/upload-pages-artifact`, deploy with `actions/deploy-pages`.
- [ ] **Step 9:** Run `npm run build`. Expected: succeeds. Commit.

---

### Task 2: Upgrade data, stats and economy

**Files:**
- Replace: `src/game/data/upgrades.ts`, `src/game/stats.ts`, `src/game/economy.ts`
- Test: `src/game/stats.test.ts`, `src/game/economy.test.ts`, `src/game/data/upgrades.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `BASE_STATS`
- Produces: `UPGRADES`, `UPGRADE_BY_ID`, `computeStats`, `levelOf`, `costOf`, `isVisible`, `canBuy`, `buy`

Upgrade table. Currency is Cheer unless marked. `×` is `costGrowth`.

| id | name | branch | max | base | × | requires | x,y |
|---|---|---|---|---|---|---|---|
| workshopKey | Workshop Key | root | 1 | 0 | 1 | none | 0,0 |
| sharperScissors | Sharper Scissors | wrapping | 10 | 5 | 1.9 | workshopKey | 0,-1 |
| stickyTape | Sticky Tape | wrapping | 5 | 40 | 2.2 | sharperScissors | 0,-2 |
| perfectFold | Perfect Fold | wrapping | 5 | 60 | 2.0 | stickyTape | -1,-2 |
| crispCorners | Crisp Corners | wrapping | 4 | 200 | 2.5 | perfectFold | -1,-3 |
| doubleTap | Double Tap | wrapping | 4 | 80 | 2.2 | stickyTape | 1,-2 |
| paperSpill | Paper Spill | wrapping | 3 | 300 | 3 | doubleTap | 1,-3 |
| widerTable | Wider Table | zone | 6 | 8 | 2.0 | workshopKey | -1,0 |
| echoWrap | Echo Wrap | zone | 3 | 150 | 3 | widerTable | -2,0 |
| longArms | Long Arms | zone | 4 | 3 canes | 2 | echoWrap | -3,0 |
| biggerMug | Bigger Mug | cocoa | 8 | 6 | 1.8 | workshopKey | 0,1 |
| marshmallows | Marshmallows | cocoa | 6 | 25 | 2.0 | biggerMug | 0,2 |
| lightTouch | Light Touch | cocoa | 4 | 50 | 2.2 | marshmallows | -1,2 |
| sugarRush | Sugar Rush | cocoa | 5 | 80 | 2.4 | marshmallows | 1,2 |
| secondWind | Second Wind | cocoa | 2 | 500 | 6 | marshmallows | 0,3 |
| cocoaPresents | Cocoa Presents | cocoa | 1 | 250 | 1 | sugarRush | 1,3 |
| fasterConveyor | Faster Conveyor | workshop | 8 | 10 | 1.8 | workshopKey | 1,0 |
| biggerFloor | Bigger Floor | workshop | 5 | 40 | 2.0 | fasterConveyor | 1,1 |
| giftTags | Gift Tags | workshop | 10 | 20 | 1.9 | fasterConveyor | 2,0 |
| mediumBoxes | Medium Boxes | workshop | 1 | 30 | 1 | giftTags | 2,-1 |
| largeBoxes | Large Boxes | workshop | 1 | 300 | 1 | mediumBoxes | 3,-1 |
| goldenPresents | Golden Presents | workshop | 3 | 800 | 3 | largeBoxes | 3,-2 |
| awkwardGifts | Awkward Gifts | workshop | 1 | 3000 | 1 | largeBoxes | 4,-1 |
| bulkOrder | Bulk Order | workshop | 5 | 150 | 2.3 | giftTags | 3,0 |
| candyCaneStripes | Candy Cane Stripes | workshop | 5 | 400 | 2.2 | bulkOrder | 4,0 |
| helperElf | Helper Elf | helpers | 3 | 5 canes | 3 | candyCaneStripes | 5,0 |
| quickHands | Quick Hands | helpers | 5 | 4 canes | 1.8 | helperElf | 5,-1 |
| strongHelpers | Strong Helpers | helpers | 5 | 4 canes | 1.8 | helperElf | 5,1 |
| ribbonBurst | Ribbon Burst | helpers | 4 | 8 canes | 2 | helperElf | 6,0 |
| chainRibbons | Chain Ribbons | helpers | 3 | 10 canes | 2 | ribbonBurst | 7,0 |
| nightShift | Night Shift | helpers | 3 | 6 canes | 2 | ribbonBurst | 6,1 |
| reindeerReady | Reindeer Ready | finale | 1 | 25000 | 1 | stickyTape, widerTable, biggerMug, giftTags, helperElf | 0,-3 |
| loadTheSleigh | Load the Sleigh | finale | 1 | 100000 | 1 | reindeerReady | 0,-4 |

Descriptions come from the spec's effect column.

Stat formulas, where each name is that node's level:

```
wrapPower = (1 + sharperScissors) * (1 + 0.2 * stickyTape)
zoneSize = 70 * (1 + 0.12 * widerTable + 0.2 * longArms)
maxEnergy = 100 + 20 * biggerMug
drainPerSec = 5 * (1 - 0.08 * marshmallows)
tapCost = 1 - 0.15 * lightTouch
energyOnWrap = sugarRush
secondWindFraction = [0, 0.25, 0.5][secondWind]
spawnInterval = 1.2 * 0.9 ** fasterConveyor
fieldCap = 8 + 3 * biggerFloor
cheerMult = 1 + 0.15 * giftTags
bulkPerPresent = bulkOrder > 0 ? 0.01 : 0
bulkCap = 0.2 * bulkOrder
caneChance = 0.02 * candyCaneStripes
critChance = 0.05 * perfectFold
critMult = 2 + 0.5 * crispCorners
doubleChance = 0.08 * doubleTap
spillFraction = [0, 0.2, 0.35, 0.5][paperSpill]
spillMargin = 30
echoFraction = [0, 0.3, 0.5, 0.7][echoWrap]
helperCount = helperElf
helperInterval = 2 * 0.88 ** quickHands
helperPowerFraction = 0.5 + 0.2 * strongHelpers
ribbonFraction = [0, 0.15, 0.25, 0.35, 0.45][ribbonBurst]
ribbonRadius = 90 * (1 + 0.25 * chainRibbons)
startPresents = 3 * nightShift
kindWeights = { small: 10, medium: mediumBoxes ? 6 : 0, large: largeBoxes ? 3 : 0,
  golden: 0.3 * goldenPresents, cocoa: cocoaPresents ? 0.6 : 0, awkward: awkwardGifts ? 0.4 : 0 }
```

Economy rules:

- `levelOf` returns the stored level, with `workshopKey` always 1.
- `costOf(id, level)` is `Math.round(baseCost * costGrowth ** level)`, the price of going from `level` to `level + 1`.
- `isVisible` is true when the node has no requirements or any requirement is at level 1 or more.
- `canBuy` is true when every requirement is at level 1 or more, the level is below `maxLevel`, and the save holds at least the cost in the node's currency.
- `buy` returns a new save with the cost deducted and the level raised, or the same save object when `canBuy` is false.

- [ ] **Step 1: Write failing tests**

```ts
// economy.test.ts
const base = (): SaveData => ({ version: 1, cheer: 0, canes: 0, levels: {}, won: false,
  stats: { shifts: 0, wrapped: 0, cheerEarned: 0, playSeconds: 0 } })

test('cost grows per level', () => {
  expect(costOf('sharperScissors', 0)).toBe(5)
  expect(costOf('sharperScissors', 1)).toBe(10)
})
test('buy deducts and raises level', () => {
  const s = buy({ ...base(), cheer: 5 }, 'sharperScissors')
  expect(s.cheer).toBe(0)
  expect(s.levels.sharperScissors).toBe(1)
})
test('cannot buy without funds, and save is unchanged', () => {
  const s = base()
  expect(buy(s, 'sharperScissors')).toBe(s)
})
test('cannot buy past max level', () => {
  const s = { ...base(), cheer: 1e9, levels: { mediumBoxes: 1, giftTags: 1, fasterConveyor: 1 } }
  expect(canBuy(s, 'mediumBoxes')).toBe(false)
})
test('cannot buy when a requirement is missing', () => {
  expect(canBuy({ ...base(), cheer: 1e9 }, 'stickyTape')).toBe(false)
})
test('cane nodes spend canes', () => {
  const s = buy({ ...base(), canes: 3, levels: { widerTable: 1, echoWrap: 1 } }, 'longArms')
  expect(s.canes).toBe(0)
})
test('reindeerReady is visible with one requirement and buyable only with all', () => {
  const s = { ...base(), cheer: 1e9, levels: { stickyTape: 1 } }
  expect(isVisible(s.levels, 'reindeerReady')).toBe(true)
  expect(canBuy(s, 'reindeerReady')).toBe(false)
})
```

```ts
// stats.test.ts
test('no upgrades gives base stats', () => {
  expect(computeStats({})).toEqual(BASE_STATS)
})
test('scissors and tape combine', () => {
  expect(computeStats({ sharperScissors: 4, stickyTape: 5 }).wrapPower).toBeCloseTo(10)
})
test('sugar rush restores energy per level', () => {
  expect(computeStats({ sugarRush: 3 }).energyOnWrap).toBe(3)
})
test('unlocks add present kinds', () => {
  expect(computeStats({ mediumBoxes: 1 }).kindWeights.medium).toBe(6)
})
test('max levels keep drain and tap cost positive', () => {
  const all = Object.fromEntries(UPGRADES.map(u => [u.id, u.maxLevel]))
  const s = computeStats(all)
  expect(s.drainPerSec).toBeGreaterThan(0)
  expect(s.tapCost).toBeGreaterThan(0)
})
```

```ts
// upgrades.test.ts
test('33 nodes, unique ids and positions, valid requirements', () => {
  expect(UPGRADES).toHaveLength(33)
  expect(new Set(UPGRADES.map(u => u.id)).size).toBe(33)
  expect(new Set(UPGRADES.map(u => `${u.x},${u.y}`)).size).toBe(33)
  for (const u of UPGRADES) for (const r of u.requires) expect(UPGRADE_BY_ID[r]).toBeDefined()
})
```

- [ ] **Step 2:** Run `npx vitest run src/game/stats.test.ts src/game/economy.test.ts src/game/data/upgrades.test.ts`. Expected: fail with "not implemented".
- [ ] **Step 3:** Implement the three files.
- [ ] **Step 4:** Run the same command. Expected: pass. Run `npx tsc -b`. Expected: no errors in these files.

---

### Task 3: Shift engine

**Files:**
- Replace: `src/game/engine.ts`
- Test: `src/game/engine.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `Rng`, `PRESENTS`, `BASE_STATS` (tests only)
- Produces: `FIELD_W`, `FIELD_H`, `createShift(stats, rng): Shift`

Rules:

- A present is a square of side `size` centred on `x, y`. The zone is a square of side `zoneSize` centred on the tap. They overlap when `|dx| < (a + b) / 2` and `|dy| < (a + b) / 2`.
- `createShift`: energy starts at `maxEnergy`. Spawn `min(fieldCap, 3 + startPresents)` presents.
- Spawning picks a kind by `kindWeights`, a position at least half its size from every edge, and a velocity in a random direction at 8 to 20 units per second.
- `tap(x, y)`: ignored when `over`. Clamp `x` to `0..FIELD_W` and `y` to `0..FIELD_H`; ignore non-finite input. Subtract `tapCost`. Remember the previous zone, then set the zone. Roll a critical (`rng() < critChance`, power × `critMult`) and a double hit (`rng() < doubleChance`, apply twice). Add power to every overlapping present. When `spillFraction > 0`, presents that miss the zone but overlap the zone grown by `spillMargin` on every side get `power * spillFraction`. When `echoFraction > 0` and there was a previous zone, presents overlapping it get `wrapPower * echoFraction`. Add a `burst` or `crit` effect. Resolve pops, then check for the end of the shift.
- Popping (`wrap >= wrapNeeded`): remove the present and add a `pop` effect and a `text` effect with the gain. Cheer gain is `0` when the kind pays none, otherwise `max(1, round(def.cheer * cheerMult * (1 + min(bulkCap, bulkPerPresent * wrapped))))`, using `wrapped` before this pop. Then `wrapped += 1`. Energy rises by `def.energy + energyOnWrap`, capped at `maxEnergy`. `rng() < caneChance` adds a Candy Cane. When `ribbonFraction > 0`, every other present whose centre is within `ribbonRadius` gains `popped.wrapNeeded * ribbonFraction`, which can chain.
- `step(dt)`: ignored when `over`. Clamp `dt` to at most 0.1. Advance `time`, drain energy, move presents and bounce them off the edges, spawn one present each `spawnInterval` while below `fieldCap`, fire each helper every `helperInterval` at a random present for `wrapPower * helperPowerFraction`, resolve pops, age effects and drop expired ones, then check for the end of the shift.
- End check: when energy is at or below 0, Second Wind refills to `maxEnergy * secondWindFraction` once if available; otherwise energy is 0 and `over` is true.

- [ ] **Step 1: Write failing tests**

```ts
const stats = (o: Partial<ShiftStats> = {}): ShiftStats => ({ ...BASE_STATS, ...o })
const quiet = (o: Partial<ShiftStats> = {}) => stats({ spawnInterval: 1e9, ...o })
const place = (s: Shift, x = 100, y = 100) => {
  const p = s.state.presents[0]
  s.state.presents = [p]
  Object.assign(p, { x, y, vx: 0, vy: 0, wrap: 0 })
  return p
}

test('starts full with three presents', () => {
  const s = createShift(stats(), mulberry32(1))
  expect(s.state.energy).toBe(100)
  expect(s.state.presents).toHaveLength(3)
})
test('tap wraps presents in the zone and costs energy', () => {
  const s = createShift(quiet(), mulberry32(1))
  const p = place(s)
  s.tap(100, 100)
  expect(p.wrap).toBe(1)
  expect(s.state.energy).toBe(99)
  expect(s.state.zone).toEqual({ x: 100, y: 100, size: 70 })
})
test('tap misses presents outside the zone', () => {
  const s = createShift(quiet(), mulberry32(1))
  const p = place(s)
  s.tap(300, 400)
  expect(p.wrap).toBe(0)
})
test('fully wrapped present pops and pays cheer', () => {
  const s = createShift(quiet({ wrapPower: 3 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.presents).toHaveLength(0)
  expect(s.state.cheer).toBe(1)
  expect(s.state.wrapped).toBe(1)
})
test('sugar rush restores energy on a pop', () => {
  const s = createShift(quiet({ wrapPower: 3, energyOnWrap: 5 }), mulberry32(1))
  place(s)
  s.state.energy = 50
  s.tap(100, 100)
  expect(s.state.energy).toBe(54)
})
test('energy drains over time and the shift ends at zero', () => {
  const s = createShift(quiet(), mulberry32(1))
  for (let i = 0; i < 300; i++) s.step(0.1)
  expect(s.state.over).toBe(true)
  expect(s.state.energy).toBe(0)
})
test('a huge dt is clamped', () => {
  const s = createShift(quiet(), mulberry32(1))
  s.step(60)
  expect(s.state.over).toBe(false)
  expect(s.state.energy).toBeCloseTo(99.5)
})
test('second wind refills once', () => {
  const s = createShift(quiet({ secondWindFraction: 0.5 }), mulberry32(1))
  s.state.energy = 0.1
  s.step(0.1)
  expect(s.state.over).toBe(false)
  expect(s.state.energy).toBe(50)
  s.state.energy = 0.1
  s.step(0.1)
  expect(s.state.over).toBe(true)
})
test('taps outside the field clamp and bad input is ignored', () => {
  const s = createShift(quiet(), mulberry32(1))
  s.tap(-50, 9999)
  expect(s.state.zone).toEqual({ x: 0, y: 560, size: 70 })
  s.tap(NaN, 10)
  expect(s.state.zone).toEqual({ x: 0, y: 560, size: 70 })
})
test('crit multiplies power', () => {
  const s = createShift(quiet({ critChance: 1, critMult: 2, wrapPower: 1 }), mulberry32(1))
  const p = place(s)
  s.tap(100, 100)
  expect(p.wrap).toBe(2)
})
test('ribbon burst wraps neighbours', () => {
  const s = createShift(quiet({ wrapPower: 3, ribbonFraction: 0.5, ribbonRadius: 90 }), mulberry32(1))
  const [a, b] = s.state.presents
  s.state.presents = [a, b]
  Object.assign(a, { x: 100, y: 100, vx: 0, vy: 0, kind: 'small', wrapNeeded: 3, wrap: 0 })
  Object.assign(b, { x: 160, y: 100, vx: 0, vy: 0, kind: 'large', wrapNeeded: 40, wrap: 0, size: 20 })
  s.tap(80, 100)
  expect(b.wrap).toBeCloseTo(1.5)
})
test('helpers wrap without taps', () => {
  const s = createShift(quiet({ helperCount: 1, helperInterval: 0.5, wrapPower: 2 }), mulberry32(1))
  const p = place(s)
  p.wrapNeeded = 100
  for (let i = 0; i < 6; i++) s.step(0.1)
  expect(p.wrap).toBeGreaterThan(0)
})
test('spawns up to the field cap', () => {
  const s = createShift(stats({ spawnInterval: 0.1, fieldCap: 5, drainPerSec: 0 }), mulberry32(1))
  for (let i = 0; i < 100; i++) s.step(0.1)
  expect(s.state.presents).toHaveLength(5)
})
```

- [ ] **Step 2:** Run `npx vitest run src/game/engine.test.ts`. Expected: fail with "not implemented".
- [ ] **Step 3:** Implement `engine.ts`.
- [ ] **Step 4:** Run the same command. Expected: pass.

---

### Task 4: Renderer, shift screen and HUD

**Files:**
- Replace: `src/render/renderer.ts`, `src/ui/ShiftScreen.tsx`
- Create: `src/ui/Hud.tsx`, `src/ui/shift.css`

**Interfaces:**
- Consumes: `createShift`, `FIELD_W`, `FIELD_H`, `computeStats`, `mulberry32`, `PRESENTS`, `useStore` (`save`, `finishShift`)
- Produces: `drawShift(ctx, state, stats, width, height)`, `ShiftScreen` default export

Behaviour:

- `ShiftScreen` creates the shift once on mount with `computeStats(save.levels)` and `mulberry32(Date.now())`.
- The canvas keeps the 360:560 ratio, fills the space under the HUD, and is centred. Its backing size is CSS size × `devicePixelRatio`. A `ResizeObserver` resizes it.
- A `requestAnimationFrame` loop calls `shift.step(dt)` and `drawShift`. The loop stops on unmount.
- `pointerdown` on the canvas converts client coordinates to field coordinates and calls `shift.tap`. Every pointer counts, so two thumbs work.
- When `state.over` becomes true, wait 600 ms, then call `finishShift({ cheer, canes, wrapped, seconds: state.time })` once.
- `Hud` shows an energy bar, Cheer this shift, Candy Canes this shift and presents wrapped. It reads from a small React state the loop updates about 10 times a second.
- `drawShift` scales by `width / FIELD_W`. It draws a floor colour, each present as a rounded square in its kind's colour with a paper-coloured fill rising from the bottom in proportion to `wrap / wrapNeeded` and the remaining wrap as a number, the zone as a translucent square with an outline, and effects: `burst` as a fading square outline, `crit` the same in gold, `pop` as an expanding ring, `text` as rising fading text.

- [ ] **Step 1:** Implement the three files and the CSS.
- [ ] **Step 2:** Run `npx tsc -b`. Expected: no errors in these files.

---

### Task 5: Save and app screens

**Files:**
- Replace: `src/game/save.ts`, `src/ui/Title.tsx`, `src/ui/Summary.tsx`, `src/ui/WinScreen.tsx`
- Create: `src/ui/Settings.tsx`, `src/ui/screens.css`, `src/game/format.ts`
- Test: `src/game/save.test.ts`, `src/game/format.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `useStore`
- Produces: `SAVE_KEY`, `newSave`, `loadSave`, `writeSave`, `clearSave`, `formatNumber(n: number): string`, `formatTime(seconds: number): string`, `Settings` default export taking `{ onClose: () => void }`

Behaviour:

- `newSave` returns zero currencies, empty levels, `won: false`, zero stats.
- `loadSave` reads `SAVE_KEY`. Missing, unparsable, wrong `version`, or non-numeric `cheer` or `canes` returns `newSave()`. Missing `levels` or `stats` fields are filled from `newSave()`. Local storage errors are caught.
- `formatNumber`: below 1000 as an integer, then `1.2K`, `3.4M`, `5.6B`. `formatTime`: `m:ss`, or `h:mm:ss` from one hour.
- `Title`: game name, a line of how to play, a Start button (labelled Continue when the save has any progress) that goes to `shift`, a Tree button when there is progress, and a gear button that opens `Settings`.
- `Summary`: presents wrapped, Cheer and Candy Canes earned from `lastResult`, current totals, and two buttons: Tech Tree (primary) and Wrap Again.
- `WinScreen`: a congratulation line, lifetime stats (shifts, presents wrapped, Cheer earned, play time), and a Keep Playing button that goes to `tree`.
- `Settings`: a modal with a Reset Progress button that asks for a second tap to confirm, then calls `resetGame`, and a Close button.

- [ ] **Step 1: Write failing tests**

```ts
// save.test.ts, with a Map-backed localStorage stub on globalThis in beforeEach
test('no save gives a new game', () => {
  expect(loadSave()).toEqual(newSave())
})
test('round trip', () => {
  const s = { ...newSave(), cheer: 42, levels: { biggerMug: 2 } }
  writeSave(s)
  expect(loadSave()).toEqual(s)
})
test('corrupt json gives a new game', () => {
  localStorage.setItem(SAVE_KEY, '{nope')
  expect(loadSave()).toEqual(newSave())
})
test('wrong version gives a new game', () => {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 99, cheer: 5 }))
  expect(loadSave()).toEqual(newSave())
})
test('missing fields are filled in', () => {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, cheer: 5, canes: 1 }))
  expect(loadSave()).toEqual({ ...newSave(), cheer: 5, canes: 1 })
})
test('clearSave removes it', () => {
  writeSave({ ...newSave(), cheer: 9 })
  clearSave()
  expect(loadSave()).toEqual(newSave())
})
```

```ts
// format.test.ts
test('formatNumber', () => {
  expect(formatNumber(999)).toBe('999')
  expect(formatNumber(1200)).toBe('1.2K')
  expect(formatNumber(3400000)).toBe('3.4M')
})
test('formatTime', () => {
  expect(formatTime(75)).toBe('1:15')
  expect(formatTime(3725)).toBe('1:02:05')
})
```

- [ ] **Step 2:** Run `npx vitest run src/game/save.test.ts src/game/format.test.ts`. Expected: fail.
- [ ] **Step 3:** Implement `save.ts`, `format.ts`, the screens and CSS.
- [ ] **Step 4:** Run the same command. Expected: pass. Run `npx tsc -b`. Expected: no errors in these files.

---

### Task 6: Tech tree screen

**Files:**
- Replace: `src/ui/TreeScreen.tsx`
- Create: `src/ui/NodePanel.tsx`, `src/ui/tree.css`

**Interfaces:**
- Consumes: `UPGRADES`, `UPGRADE_BY_ID`, `levelOf`, `costOf`, `isVisible`, `canBuy`, `useStore` (`save`, `buyUpgrade`, `go`)
- Produces: `TreeScreen` default export

Behaviour:

- A top bar shows Cheer and Candy Canes. A bottom bar has a Start Shift button that goes to `shift`.
- The map is a large inner layer moved with a CSS transform. One-finger drag pans it using pointer events with pointer capture. A drag of more than 8 px does not count as a tap. The view starts centred on the root node.
- Each node sits at `x * 92, y * 92` from the centre, as a 68 px rounded square showing a short name and `level/max`. Colour is by branch. Only nodes passing `isVisible` are drawn.
- Node states: maxed (solid, tick mark), affordable (bright outline, gentle pulse), not affordable (dim), requirements missing (dashed outline).
- An SVG layer draws a line from each visible node to `requires[0]`.
- Tapping a node selects it and opens `NodePanel` above the bottom bar: name, description, `Level a / b`, cost with its currency, any missing requirements by name, and a Buy button disabled unless `canBuy`. Buy calls `buyUpgrade`. The panel stays open so the player can buy several levels. Tapping empty map closes it.
- `workshopKey` shows as owned with no Buy button.

- [ ] **Step 1:** Implement the three files.
- [ ] **Step 2:** Run `npx tsc -b`. Expected: no errors in these files.

---

### Task 7: Integration check

- [ ] **Step 1:** Run `npm test` and `npm run build`. Expected: both pass. Fix any mismatch between tasks.
- [ ] **Step 2:** Run `npm run dev`, open it in Chrome at a 390 × 844 viewport, play one shift, buy a node, reload and confirm the save persists.
- [ ] **Step 3:** Commit.

---

### Task 8: Balance simulation and tuning

**Files:**
- Create: `scripts/simulate.ts`
- Modify: `src/game/data/upgrades.ts` (costs only), `src/game/data/presents.ts`, `src/game/data/baseStats.ts` if needed

**Interfaces:**
- Consumes: `createShift`, `computeStats`, `UPGRADES`, `canBuy`, `buy`, `costOf`, `levelOf`, `newSave`, `mulberry32`

Behaviour:

- The bot plays shifts at a 1/30 s step and taps 4 times a second at the centre of the present that needs the least remaining wrap.
- After each shift it adds earnings to the save, then buys the cheapest buyable node repeatedly until nothing is affordable. Once `reindeerReady` is owned it saves for `loadTheSleigh`.
- Clock: shift seconds plus 12 seconds per tree visit.
- Output: a line every 10 shifts (minutes elapsed, Cheer per shift, nodes owned) and the total minutes to win. It stops at 300 minutes.
- It runs 3 seeds and prints the average.

- [ ] **Step 1:** Write the script and run `npm run sim`.
- [ ] **Step 2:** Adjust costs and present values until the average lands between 60 and 100 bot minutes, with no stretch longer than 5 shifts where nothing is affordable, and Candy Cane nodes reachable. A human is slower than the bot, which is why the bot target sits below 120.
- [ ] **Step 3:** Run `npm test`. Expected: pass; update cost assertions in `economy.test.ts` if base costs changed. Commit.

---

### Task 9: Phone check and wrap-up

- [ ] **Step 1:** In Chrome at 390 × 844 with touch emulation: play several shifts, pan the tree, buy nodes in each branch, rotate the viewport mid-shift and confirm taps still land correctly.
- [ ] **Step 2:** Load a boosted save through the console, buy `loadTheSleigh`, confirm the win screen and Keep Playing.
- [ ] **Step 3:** Confirm reset works from Settings.
- [ ] **Step 4:** Run `npm run build` and serve `dist` from a subpath to confirm relative asset paths work.
- [ ] **Step 5:** Commit. Report to the user how to add the remote and enable Pages.
