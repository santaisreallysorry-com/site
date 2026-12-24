import { test, expect } from 'vitest'
import { createShift, FIELD_W, FIELD_H, MAX_PRESENTS } from './engine'
import { mulberry32 } from './rng'
import { computeStats } from './stats'
import { BASE_STATS } from './data/baseStats'
import { UPGRADES } from './data/upgrades'
import type { Shift, ShiftStats } from './types'

const begun = (...args: Parameters<typeof createShift>) => {
  const shift = createShift(...args)
  shift.state.started = true
  return shift
}

const stats = (o: Partial<ShiftStats> = {}): ShiftStats => ({
  ...BASE_STATS,
  drainPerSec: 5,
  fieldCap: 8,
  rushSeconds: Infinity,
  chaosRamp: 0,
  drainExponent: 1,
  ...o,
})
const quiet = (o: Partial<ShiftStats> = {}) => stats({ spawnInterval: 1e9, ...o })
const place = (s: Shift, x = 100, y = 100) => {
  const p = s.state.presents[0]
  s.state.presents = [p]
  Object.assign(p, { x, y, vx: 0, vy: 0, wrap: 0 })
  return p
}

test('starts full with three presents', () => {
  const s = begun(stats(), mulberry32(1))
  expect(s.state.energy).toBe(100)
  expect(s.state.presents).toHaveLength(3)
})
test('tap wraps presents in the zone and costs energy', () => {
  const s = begun(quiet(), mulberry32(1))
  const p = place(s)
  s.tap(100, 100)
  expect(p.wrap).toBe(1)
  expect(s.state.energy).toBe(99)
  expect(s.state.zone).toEqual({ x: 100, y: 100, size: 70 })
})
test('tap misses presents outside the zone', () => {
  const s = begun(quiet(), mulberry32(1))
  const p = place(s)
  s.tap(300, 300)
  expect(p.wrap).toBe(0)
})
test('fully wrapped present pops and pays cheer', () => {
  const s = begun(quiet({ wrapPower: 3 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.presents).toHaveLength(0)
  expect(s.state.cheer).toBe(1)
  expect(s.state.wrapped).toBe(1)
})
test('sugar rush restores energy on a pop', () => {
  const s = begun(quiet({ wrapPower: 3, energyOnWrap: 5 }), mulberry32(1))
  place(s)
  s.state.energy = 50
  s.tap(100, 100)
  expect(s.state.energy).toBe(54)
})
test('energy drains over time and the shift ends at zero', () => {
  const s = begun(quiet(), mulberry32(1))
  for (let i = 0; i < 300; i++) s.step(0.1)
  expect(s.state.over).toBe(true)
  expect(s.state.energy).toBe(0)
})
test('a huge dt is clamped', () => {
  const s = begun(quiet(), mulberry32(1))
  s.step(60)
  expect(s.state.over).toBe(false)
  expect(s.state.energy).toBeCloseTo(99.5)
})
test('second wind refills once', () => {
  const s = begun(quiet({ secondWindFraction: 0.5 }), mulberry32(1))
  s.state.energy = 0.1
  s.step(0.1)
  expect(s.state.over).toBe(false)
  expect(s.state.energy).toBe(50)
  s.state.energy = 0.1
  s.step(0.1)
  expect(s.state.over).toBe(true)
})
test('taps outside the field clamp and bad input is ignored', () => {
  const s = begun(quiet(), mulberry32(1))
  s.tap(-50, 9999)
  expect(s.state.zone).toEqual({ x: 0, y: FIELD_H, size: 70 })
  s.tap(NaN, 10)
  expect(s.state.zone).toEqual({ x: 0, y: FIELD_H, size: 70 })
})
test('crit multiplies power', () => {
  const s = begun(quiet({ critChance: 1, critMult: 2, wrapPower: 1 }), mulberry32(1))
  const p = place(s)
  s.tap(100, 100)
  expect(p.wrap).toBe(2)
})
test('ribbon burst wraps neighbours', () => {
  const s = begun(quiet({ wrapPower: 3, ribbonFraction: 0.5, ribbonRadius: 90 }), mulberry32(1))
  const [a, b] = s.state.presents
  s.state.presents = [a, b]
  Object.assign(a, { x: 100, y: 100, vx: 0, vy: 0, kind: 'small', wrapNeeded: 3, wrap: 0 })
  Object.assign(b, { x: 160, y: 100, vx: 0, vy: 0, kind: 'large', wrapNeeded: 40, wrap: 0, size: 20 })
  s.tap(80, 100)
  expect(b.wrap).toBeCloseTo(1.5)
})
test('helpers wrap without taps', () => {
  const s = begun(quiet({ helperCount: 1, helperInterval: 0.5, wrapPower: 2 }), mulberry32(1))
  const p = place(s)
  p.wrapNeeded = 100
  for (let i = 0; i < 6; i++) s.step(0.1)
  expect(p.wrap).toBeGreaterThan(0)
})
test('spawns up to the field cap', () => {
  const s = begun(stats({ spawnInterval: 0.1, fieldCap: 5, drainPerSec: 0 }), mulberry32(1))
  for (let i = 0; i < 100; i++) s.step(0.1)
  expect(s.state.presents).toHaveLength(5)
})

test('start presents add to the opening field up to the cap', () => {
  expect(createShift(stats({ startPresents: 2 }), mulberry32(1)).state.presents).toHaveLength(5)
  expect(createShift(stats({ startPresents: 20 }), mulberry32(1)).state.presents).toHaveLength(8)
})
test('new presents sit inside the field with a drifting velocity', () => {
  const s = begun(stats({ startPresents: 5 }), mulberry32(7))
  for (const p of s.state.presents) {
    expect(p.x).toBeGreaterThanOrEqual(p.size / 2)
    expect(p.x).toBeLessThanOrEqual(FIELD_W - p.size / 2)
    expect(p.y).toBeGreaterThanOrEqual(p.size / 2)
    expect(p.y).toBeLessThanOrEqual(FIELD_H - p.size / 2)
    const speed = Math.hypot(p.vx, p.vy)
    expect(speed).toBeGreaterThanOrEqual(8 - 1e-9)
    expect(speed).toBeLessThanOrEqual(20 + 1e-9)
    expect(p.wrap).toBe(0)
    expect(p.kind).toBe('small')
    expect(p.size).toBe(46)
    expect(p.wrapNeeded).toBe(3)
  }
  expect(new Set(s.state.presents.map((p) => p.id)).size).toBe(8)
})
test('zero kind weights fall back to small boxes', () => {
  const kindWeights = { small: 0, medium: 0, large: 0, golden: 0, cocoa: 0, awkward: 0 }
  const s = begun(stats({ kindWeights }), mulberry32(1))
  expect(s.state.presents.every((p) => p.kind === 'small')).toBe(true)
})
test('kind weights choose the present kind', () => {
  const kindWeights = { small: 0, medium: 0, large: 0, golden: 4, cocoa: 0, awkward: 0 }
  const s = begun(stats({ kindWeights }), mulberry32(1))
  expect(s.state.presents.every((p) => p.kind === 'golden' && p.size === 56 && p.wrapNeeded === 300)).toBe(true)
})
test('double hit applies twice', () => {
  const s = begun(quiet({ doubleChance: 1 }), mulberry32(1))
  const p = place(s)
  s.tap(100, 100)
  expect(p.wrap).toBe(2)
})
test('paper spill wraps presents just outside the zone', () => {
  const s = begun(quiet({ spillFraction: 0.5, spillMargin: 30 }), mulberry32(1))
  const p = place(s)
  s.tap(170, 100)
  expect(p.wrap).toBe(0.5)
  s.tap(190, 100)
  expect(p.wrap).toBe(0.5)
  s.tap(100, 100)
  expect(p.wrap).toBe(1.5)
})
test('echo wrap hits the previous zone', () => {
  const s = begun(quiet({ echoFraction: 0.5 }), mulberry32(1))
  const p = place(s)
  p.wrapNeeded = 100
  s.tap(100, 100)
  expect(p.wrap).toBe(1)
  s.tap(300, 300)
  expect(p.wrap).toBe(1.5)
  s.tap(300, 300)
  expect(p.wrap).toBe(1.5)
})
test('cocoa present restores energy and pays no cheer', () => {
  const s = begun(quiet(), mulberry32(1))
  const p = place(s)
  Object.assign(p, { kind: 'cocoa', wrapNeeded: 1 })
  s.state.energy = 50
  s.tap(100, 100)
  expect(s.state.energy).toBe(64)
  expect(s.state.cheer).toBe(0)
  expect(s.state.wrapped).toBe(1)
  expect(s.state.effects.find((e) => e.kind === 'text')?.text).toBe('+15⚡')
})
test('energy from a pop never exceeds the maximum', () => {
  const s = begun(quiet({ wrapPower: 3, energyOnWrap: 50 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.energy).toBe(100)
})
test('bulk order scales cheer by presents already wrapped', () => {
  const s = begun(quiet({ wrapPower: 3, bulkPerPresent: 0.5, bulkCap: 1 }), mulberry32(1))
  place(s)
  s.state.wrapped = 4
  s.tap(100, 100)
  expect(s.state.cheer).toBe(2)
  expect(s.state.wrapped).toBe(5)
})
test('cheer multiplier rounds and pays at least one', () => {
  const s = begun(quiet({ wrapPower: 3, cheerMult: 0.1 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.cheer).toBe(1)
})
test('candy cane chance awards a cane', () => {
  const s = begun(quiet({ wrapPower: 3, caneChance: 1 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.canes).toBe(1)
  expect(s.state.effects.find((e) => e.kind === 'text')?.text).toContain('+1🍬')
})
test('ribbon bursts chain', () => {
  const s = begun(quiet({ wrapPower: 3, ribbonFraction: 1, ribbonRadius: 90 }), mulberry32(1))
  const [a, b, c] = s.state.presents
  Object.assign(a, { x: 40, y: 100, vx: 0, vy: 0, wrap: 0 })
  Object.assign(b, { x: 120, y: 100, vx: 0, vy: 0, wrap: 0 })
  Object.assign(c, { x: 200, y: 100, vx: 0, vy: 0, wrap: 0 })
  s.tap(20, 100)
  expect(s.state.presents).toHaveLength(0)
  expect(s.state.wrapped).toBe(3)
  expect(s.state.cheer).toBe(3)
})
test('tap and pop add effects that expire', () => {
  const s = begun(quiet({ wrapPower: 3, drainPerSec: 0 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.effects).toEqual([
    { kind: 'burst', x: 100, y: 100, size: 70, text: '', age: 0, ttl: 0.25 },
    { kind: 'pop', x: 100, y: 100, size: 46, text: '', age: 0, ttl: 0.35 },
    { kind: 'text', x: 100, y: 100, size: 46, text: '+1', age: 0, ttl: 0.8 },
  ])
  for (let i = 0; i < 3; i++) s.step(0.1)
  expect(s.state.effects.map((e) => e.kind)).toEqual(['pop', 'text'])
  for (let i = 0; i < 6; i++) s.step(0.1)
  expect(s.state.effects).toHaveLength(0)
})
test('a critical tap adds a crit effect', () => {
  const s = begun(quiet({ critChance: 1 }), mulberry32(1))
  s.tap(50, 60)
  expect(s.state.effects[0]).toMatchObject({ kind: 'crit', x: 50, y: 60, size: 70 })
})
test('presents move and bounce off the edges', () => {
  const s = begun(quiet({ drainPerSec: 0 }), mulberry32(1))
  const p = place(s, 100, 100)
  Object.assign(p, { vx: 10, vy: -20 })
  s.step(0.1)
  expect(p.x).toBeCloseTo(101)
  expect(p.y).toBeCloseTo(98)
  Object.assign(p, { x: FIELD_W - 20, y: 20, vx: 100, vy: -100 })
  s.step(0.1)
  expect(p.x).toBe(FIELD_W - 23)
  expect(p.y).toBe(23)
  expect(p.vx).toBe(-100)
  expect(p.vy).toBe(100)
})
test('time advances with each step', () => {
  const s = begun(quiet(), mulberry32(1))
  s.step(0.05)
  s.step(0.05)
  expect(s.state.time).toBeCloseTo(0.1)
})
test('nothing happens once the shift is over', () => {
  const s = begun(quiet(), mulberry32(1))
  const p = place(s)
  s.state.over = true
  s.tap(100, 100)
  s.step(0.1)
  expect(p.wrap).toBe(0)
  expect(s.state.zone).toBeNull()
  expect(s.state.energy).toBe(100)
  expect(s.state.time).toBe(0)
})
test('the last tap can end the shift', () => {
  const s = begun(quiet(), mulberry32(1))
  s.state.energy = 1
  s.tap(10, 10)
  expect(s.state.over).toBe(true)
  expect(s.state.energy).toBe(0)
})
test('helpers fire once per interval each', () => {
  const s = begun(quiet({ helperCount: 2, helperInterval: 1, helperPowerFraction: 0.5, wrapPower: 2, drainPerSec: 0 }), mulberry32(1))
  const p = place(s)
  p.wrapNeeded = 1000
  for (let i = 0; i < 103; i++) s.step(0.1)
  expect(p.wrap).toBe(20)
})
test('same seed gives the same shift', () => {
  const run = () => {
    const s = begun(stats({ helperCount: 1, critChance: 0.3, caneChance: 0.2 }), mulberry32(42))
    for (let i = 0; i < 100; i++) {
      s.step(0.05)
      if (i % 3 === 0) s.tap(60 + (i * 37) % 240, 60 + (i * 53) % 440)
    }
    return s.state
  }
  expect(run()).toEqual(run())
})

const popAll = (o: Partial<ShiftStats>) => {
  const s = begun(
    stats({ energyOnWrap: 5, spawnInterval: 0.25, fieldCap: 30, wrapPower: 1e6, zoneSize: 2000, ...o }),
    mulberry32(3),
  )
  let sinceTap = 0
  while (!s.state.over && s.state.time < 300) {
    s.step(1 / 30)
    sinceTap += 1 / 30
    if (sinceTap >= 0.25) {
      sinceTap -= 0.25
      s.tap(FIELD_W / 2, FIELD_H / 2)
    }
  }
  return s.state
}

test('rush starts at one and grows with shift time', () => {
  const s = begun(quiet({ rushSeconds: 10, drainPerSec: 0 }), mulberry32(1))
  expect(s.state.rush).toBe(1)
  for (let i = 0; i < 50; i++) s.step(0.1)
  expect(s.state.rush).toBeCloseTo(1.5)
  for (let i = 0; i < 50; i++) s.step(0.1)
  expect(s.state.rush).toBeCloseTo(2)
})
test('rush stays at one when rush seconds is not a positive number', () => {
  for (const rushSeconds of [Infinity, 0, -5, NaN]) {
    const s = begun(quiet({ rushSeconds, drainPerSec: 0 }), mulberry32(1))
    for (let i = 0; i < 50; i++) s.step(0.1)
    expect(s.state.rush).toBe(1)
  }
})
test('drain scales with rush and tap cost does not', () => {
  const s = begun(quiet({ rushSeconds: 10 }), mulberry32(1))
  s.step(0.1)
  expect(s.state.rush).toBeCloseTo(1.01)
  expect(s.state.energy).toBeCloseTo(100 - 5 * 1.01 * 0.1)
  s.state.time = 20
  s.state.energy = 50
  s.step(0.1)
  expect(s.state.rush).toBeCloseTo(3.01)
  expect(s.state.energy).toBeCloseTo(50 - 5 * 3.01 * 0.1)
  const before = s.state.energy
  s.tap(300, 300)
  expect(s.state.energy).toBeCloseTo(before - 1)
})
test('opening presents have value one', () => {
  const s = begun(stats({ rushSeconds: 10, startPresents: 3 }), mulberry32(1))
  expect(s.state.presents).toHaveLength(6)
  expect(s.state.presents.every((p) => p.value === 1 && p.wrapNeeded === 3)).toBe(true)
})
test('a present spawned later needs more wrap and pays more cheer', () => {
  const s = begun(stats({ rushSeconds: 10, spawnInterval: 19.95, drainPerSec: 0, wrapPower: 8 }), mulberry32(1))
  for (let i = 0; i < 200; i++) s.step(0.1)
  expect(s.state.presents).toHaveLength(4)
  const [early, , , late] = s.state.presents
  expect(early.value).toBe(1)
  expect(early.wrapNeeded).toBe(3)
  expect(late.value).toBeCloseTo(3)
  expect(late.wrapNeeded).toBe(9)
  s.state.presents = [early, late]
  Object.assign(early, { x: 60, y: 100, vx: 0, vy: 0 })
  Object.assign(late, { x: 300, y: 300, vx: 0, vy: 0 })
  s.tap(60, 100)
  expect(s.state.cheer).toBe(1)
  s.tap(300, 300)
  expect(s.state.presents).toEqual([late])
  expect(s.state.cheer).toBe(1)
  s.tap(300, 300)
  expect(s.state.presents).toHaveLength(0)
  expect(s.state.cheer).toBe(4)
})
test('value multiplies with the cheer multiplier and bulk bonus', () => {
  const s = begun(
    stats({ rushSeconds: 10, spawnInterval: 19.95, drainPerSec: 0, wrapPower: 9, cheerMult: 1.5, bulkPerPresent: 0.5, bulkCap: 1 }),
    mulberry32(1),
  )
  for (let i = 0; i < 200; i++) s.step(0.1)
  const late = s.state.presents[3]
  s.state.presents = [late]
  Object.assign(late, { x: 100, y: 100, vx: 0, vy: 0 })
  s.state.wrapped = 4
  s.tap(100, 100)
  expect(s.state.cheer).toBe(9)
})
test('cocoa present energy does not scale with rush', () => {
  const kindWeights = { small: 0, medium: 0, large: 0, golden: 0, cocoa: 1, awkward: 0 }
  const s = begun(
    stats({ rushSeconds: 10, spawnInterval: 19.95, drainPerSec: 0, wrapPower: 60, kindWeights }),
    mulberry32(1),
  )
  for (let i = 0; i < 200; i++) s.step(0.1)
  const late = s.state.presents[3]
  expect(late.kind).toBe('cocoa')
  expect(late.wrapNeeded).toBe(60)
  s.state.presents = [late]
  Object.assign(late, { x: 100, y: 100, vx: 0, vy: 0 })
  s.state.energy = 50
  s.tap(100, 100)
  expect(s.state.presents).toHaveLength(0)
  expect(s.state.energy).toBe(64)
  expect(s.state.cheer).toBe(0)
})
test('ribbon burst uses the rush-scaled wrap of the popped present', () => {
  const s = begun(
    stats({ rushSeconds: 10, spawnInterval: 19.95, drainPerSec: 0, wrapPower: 9, ribbonFraction: 0.5, ribbonRadius: 90 }),
    mulberry32(1),
  )
  for (let i = 0; i < 200; i++) s.step(0.1)
  const [neighbour, , , late] = s.state.presents
  s.state.presents = [late, neighbour]
  Object.assign(late, { x: 100, y: 100, vx: 0, vy: 0 })
  Object.assign(neighbour, { x: 180, y: 100, vx: 0, vy: 0, wrapNeeded: 100, wrap: 0 })
  s.tap(80, 100)
  expect(s.state.presents).toEqual([neighbour])
  expect(neighbour.wrap).toBeCloseTo(4.5)
})
test('a shift with strong energy gain on wrap still ends because of rush', () => {
  const state = popAll({ rushSeconds: 15 })
  expect(state.over).toBe(true)
  expect(state.time).toBeLessThan(120)
  expect(state.wrapped).toBeGreaterThan(100)
  expect(state.rush).toBeGreaterThan(3)
})
test('the same shift without rush outlasts the time limit', () => {
  const state = popAll({ rushSeconds: Infinity })
  expect(state.over).toBe(false)
  expect(state.energy).toBeGreaterThan(50)
})

const stepFor = (s: Shift, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 10); i++) s.step(0.1)
}

test('chaos starts at one and follows rush times the ramp', () => {
  const s = begun(quiet({ rushSeconds: 10, chaosRamp: 2, drainPerSec: 0 }), mulberry32(1))
  expect(s.state.chaos).toBe(1)
  stepFor(s, 5)
  expect(s.state.rush).toBeCloseTo(1.5)
  expect(s.state.chaos).toBeCloseTo(2)
  stepFor(s, 5)
  expect(s.state.chaos).toBeCloseTo(3)
})
test('chaos stays at one without a positive ramp', () => {
  for (const chaosRamp of [0, -1, NaN]) {
    const s = begun(quiet({ rushSeconds: 10, chaosRamp, drainPerSec: 0 }), mulberry32(1))
    stepFor(s, 5)
    expect(s.state.rush).toBeCloseTo(1.5)
    expect(s.state.chaos).toBe(1)
  }
})
test('presents arrive faster as chaos grows', () => {
  const arrivals = (chaosRamp: number) => {
    const s = begun(
      stats({ rushSeconds: 10, chaosRamp, spawnInterval: 1, fieldCap: 1000, drainPerSec: 0 }),
      mulberry32(1),
    )
    const start = s.state.presents.length
    stepFor(s, 5)
    const early = s.state.presents.length - start
    stepFor(s, 10)
    const before = s.state.presents.length
    stepFor(s, 5)
    return { early, late: s.state.presents.length - before }
  }
  const flat = arrivals(0)
  expect(flat.early).toBeGreaterThanOrEqual(4)
  expect(Math.abs(flat.late - flat.early)).toBeLessThanOrEqual(1)
  const ramped = arrivals(1)
  expect(ramped.early).toBeGreaterThanOrEqual(flat.early)
  expect(ramped.late).toBeGreaterThanOrEqual(13)
  expect(ramped.late).toBeGreaterThanOrEqual(2 * ramped.early)
})
test('the floor limit rises with the square root of chaos', () => {
  const s = begun(
    stats({ rushSeconds: 10, chaosRamp: 3, spawnInterval: 0.02, fieldCap: 8, drainPerSec: 0 }),
    mulberry32(1),
  )
  s.step(0.1)
  s.step(0.1)
  expect(s.state.presents).toHaveLength(8)
  stepFor(s, 9.8)
  expect(s.state.chaos).toBeCloseTo(4)
  expect(s.state.presents).toHaveLength(16)
  const flat = begun(
    stats({ rushSeconds: 10, chaosRamp: 0, spawnInterval: 0.02, fieldCap: 8, drainPerSec: 0 }),
    mulberry32(1),
  )
  stepFor(flat, 10)
  expect(flat.state.presents).toHaveLength(8)
})
test('new presents drift faster with chaos, up to three times', () => {
  const s = begun(
    stats({ rushSeconds: 10, chaosRamp: 1, spawnInterval: 1, fieldCap: 1000, drainPerSec: 0 }),
    mulberry32(1),
  )
  stepFor(s, 40)
  const speeds = s.state.presents.map((p) => ({ value: p.value, speed: Math.hypot(p.vx, p.vy) }))
  for (const { value, speed } of speeds) {
    const boost = Math.min(3, value)
    expect(speed).toBeGreaterThanOrEqual(8 * boost - 1e-9)
    expect(speed).toBeLessThanOrEqual(20 * boost + 1e-9)
  }
  expect(speeds.some(({ value }) => value > 3)).toBe(true)
  expect(Math.max(...speeds.map(({ speed }) => speed))).toBeGreaterThan(40)
})
test('the floor never holds more than the hard ceiling', () => {
  const s = begun(
    stats({ rushSeconds: 5, chaosRamp: 5, spawnInterval: 0.02, fieldCap: 1000, startPresents: 500, drainPerSec: 0 }),
    mulberry32(1),
  )
  expect(MAX_PRESENTS).toBe(60)
  expect(s.state.presents).toHaveLength(MAX_PRESENTS)
  for (let i = 0; i < 200; i++) {
    s.step(0.1)
    expect(s.state.presents.length).toBeLessThanOrEqual(MAX_PRESENTS)
  }
  s.state.presents.length = 10
  stepFor(s, 2)
  expect(s.state.presents).toHaveLength(MAX_PRESENTS)
})
test('drain grows with rush raised to the drain exponent', () => {
  const s = begun(quiet({ rushSeconds: 10, drainExponent: 3 }), mulberry32(1))
  s.state.time = 10
  s.state.energy = 50
  s.step(0.1)
  expect(s.state.rush).toBeCloseTo(2.01)
  expect(s.state.energy).toBeCloseTo(50 - 5 * 2.01 ** 3 * 0.1)
})
test('a drain exponent that is not positive falls back to linear', () => {
  for (const drainExponent of [0, -2, NaN]) {
    const s = begun(quiet({ rushSeconds: 10, drainExponent }), mulberry32(1))
    s.state.time = 10
    s.state.energy = 50
    s.step(0.1)
    expect(s.state.energy).toBeCloseTo(50 - 5 * 2.01 * 0.1)
  }
})
test('with the spawn ramp a linear drain no longer ends the shift', () => {
  const state = popAll({ rushSeconds: 15, chaosRamp: 1.25, drainExponent: 1 })
  expect(state.over).toBe(false)
  expect(state.wrapped).toBeGreaterThan(5000)
})
test('with the spawn ramp a steeper drain still ends the shift', () => {
  const state = popAll({ rushSeconds: 15, chaosRamp: 1.25, drainExponent: 3 })
  expect(state.over).toBe(true)
  expect(state.time).toBeLessThan(120)
  expect(state.wrapped).toBeGreaterThan(100)
})
test('every upgrade bought and a bot that pops everything still ends the shift', () => {
  const all = Object.fromEntries(UPGRADES.map((u) => [u.id, u.maxLevel]))
  for (const tapsPerSecond of [4, 30]) {
    const s = begun({ ...computeStats(all), wrapPower: 1e9, zoneSize: 5000 }, mulberry32(7))
    let sinceTap = 0
    let peak = 0
    while (!s.state.over && s.state.time < 300) {
      s.step(1 / 30)
      peak = Math.max(peak, s.state.presents.length)
      sinceTap += 1 / 30
      if (sinceTap >= 1 / tapsPerSecond) {
        sinceTap -= 1 / tapsPerSecond
        s.tap(FIELD_W / 2, FIELD_H / 2)
      }
    }
    expect(s.state.over).toBe(true)
    expect(s.state.time).toBeLessThan(120)
    expect(s.state.wrapped).toBeGreaterThan(500)
    expect(peak).toBeLessThanOrEqual(MAX_PRESENTS)
  }
})

test('nothing drains or arrives until the first tap, but presents still drift', () => {
  const s = createShift(stats({ spawnInterval: 0.05, fieldCap: 20 }), mulberry32(1))
  expect(s.state.started).toBe(false)
  const count = s.state.presents.length
  const first = s.state.presents[0]
  Object.assign(first, { x: 100, y: 100, vx: 10, vy: 0 })
  for (let i = 0; i < 50; i++) s.step(0.1)
  expect(s.state.time).toBe(0)
  expect(s.state.rush).toBe(1)
  expect(s.state.energy).toBe(s.state.maxEnergy)
  expect(s.state.presents).toHaveLength(count)
  expect(s.state.over).toBe(false)
  expect(first.x).toBeCloseTo(150)
})

test('helpers wait for the first tap too', () => {
  const s = createShift(stats({ helperCount: 3, helperInterval: 0.1, wrapPower: 5, spawnInterval: 1e9 }), mulberry32(1))
  for (let i = 0; i < 30; i++) s.step(0.1)
  expect(s.state.wrapped).toBe(0)
  expect(s.state.presents.every((p) => p.wrap === 0)).toBe(true)
})

test('the first tap starts the clock, the drain and the conveyor', () => {
  const s = createShift(stats({ spawnInterval: 0.05, fieldCap: 20 }), mulberry32(1))
  const count = s.state.presents.length
  s.tap(590, 330)
  expect(s.state.started).toBe(true)
  const afterTap = s.state.energy
  for (let i = 0; i < 10; i++) s.step(0.1)
  expect(s.state.time).toBeCloseTo(1)
  expect(s.state.energy).toBeLessThan(afterTap)
  expect(s.state.presents.length).toBeGreaterThan(count)
})
