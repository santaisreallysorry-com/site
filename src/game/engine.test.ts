import { test, expect } from 'vitest'
import { createShift, FIELD_W, FIELD_H } from './engine'
import { mulberry32 } from './rng'
import { BASE_STATS } from './data/baseStats'
import type { Shift, ShiftStats } from './types'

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

test('start presents add to the opening field up to the cap', () => {
  expect(createShift(stats({ startPresents: 2 }), mulberry32(1)).state.presents).toHaveLength(5)
  expect(createShift(stats({ startPresents: 20 }), mulberry32(1)).state.presents).toHaveLength(8)
})
test('new presents sit inside the field with a drifting velocity', () => {
  const s = createShift(stats({ startPresents: 5 }), mulberry32(7))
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
    expect(p.size).toBe(34)
    expect(p.wrapNeeded).toBe(3)
  }
  expect(new Set(s.state.presents.map((p) => p.id)).size).toBe(8)
})
test('zero kind weights fall back to small boxes', () => {
  const kindWeights = { small: 0, medium: 0, large: 0, golden: 0, cocoa: 0, awkward: 0 }
  const s = createShift(stats({ kindWeights }), mulberry32(1))
  expect(s.state.presents.every((p) => p.kind === 'small')).toBe(true)
})
test('kind weights choose the present kind', () => {
  const kindWeights = { small: 0, medium: 0, large: 0, golden: 4, cocoa: 0, awkward: 0 }
  const s = createShift(stats({ kindWeights }), mulberry32(1))
  expect(s.state.presents.every((p) => p.kind === 'golden' && p.size === 40 && p.wrapNeeded === 30)).toBe(true)
})
test('double hit applies twice', () => {
  const s = createShift(quiet({ doubleChance: 1 }), mulberry32(1))
  const p = place(s)
  s.tap(100, 100)
  expect(p.wrap).toBe(2)
})
test('paper spill wraps presents just outside the zone', () => {
  const s = createShift(quiet({ spillFraction: 0.5, spillMargin: 30 }), mulberry32(1))
  const p = place(s)
  s.tap(170, 100)
  expect(p.wrap).toBe(0.5)
  s.tap(190, 100)
  expect(p.wrap).toBe(0.5)
  s.tap(100, 100)
  expect(p.wrap).toBe(1.5)
})
test('echo wrap hits the previous zone', () => {
  const s = createShift(quiet({ echoFraction: 0.5 }), mulberry32(1))
  const p = place(s)
  p.wrapNeeded = 100
  s.tap(100, 100)
  expect(p.wrap).toBe(1)
  s.tap(300, 400)
  expect(p.wrap).toBe(1.5)
  s.tap(300, 400)
  expect(p.wrap).toBe(1.5)
})
test('cocoa present restores energy and pays no cheer', () => {
  const s = createShift(quiet(), mulberry32(1))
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
  const s = createShift(quiet({ wrapPower: 3, energyOnWrap: 50 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.energy).toBe(100)
})
test('bulk order scales cheer by presents already wrapped', () => {
  const s = createShift(quiet({ wrapPower: 3, bulkPerPresent: 0.5, bulkCap: 1 }), mulberry32(1))
  place(s)
  s.state.wrapped = 4
  s.tap(100, 100)
  expect(s.state.cheer).toBe(2)
  expect(s.state.wrapped).toBe(5)
})
test('cheer multiplier rounds and pays at least one', () => {
  const s = createShift(quiet({ wrapPower: 3, cheerMult: 0.1 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.cheer).toBe(1)
})
test('candy cane chance awards a cane', () => {
  const s = createShift(quiet({ wrapPower: 3, caneChance: 1 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.canes).toBe(1)
  expect(s.state.effects.find((e) => e.kind === 'text')?.text).toContain('+1🍬')
})
test('ribbon bursts chain', () => {
  const s = createShift(quiet({ wrapPower: 3, ribbonFraction: 1, ribbonRadius: 90 }), mulberry32(1))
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
  const s = createShift(quiet({ wrapPower: 3, drainPerSec: 0 }), mulberry32(1))
  place(s)
  s.tap(100, 100)
  expect(s.state.effects).toEqual([
    { kind: 'burst', x: 100, y: 100, size: 70, text: '', age: 0, ttl: 0.25 },
    { kind: 'pop', x: 100, y: 100, size: 34, text: '', age: 0, ttl: 0.35 },
    { kind: 'text', x: 100, y: 100, size: 34, text: '+1', age: 0, ttl: 0.8 },
  ])
  for (let i = 0; i < 3; i++) s.step(0.1)
  expect(s.state.effects.map((e) => e.kind)).toEqual(['pop', 'text'])
  for (let i = 0; i < 6; i++) s.step(0.1)
  expect(s.state.effects).toHaveLength(0)
})
test('a critical tap adds a crit effect', () => {
  const s = createShift(quiet({ critChance: 1 }), mulberry32(1))
  s.tap(50, 60)
  expect(s.state.effects[0]).toMatchObject({ kind: 'crit', x: 50, y: 60, size: 70 })
})
test('presents move and bounce off the edges', () => {
  const s = createShift(quiet({ drainPerSec: 0 }), mulberry32(1))
  const p = place(s, 100, 100)
  Object.assign(p, { vx: 10, vy: -20 })
  s.step(0.1)
  expect(p.x).toBeCloseTo(101)
  expect(p.y).toBeCloseTo(98)
  Object.assign(p, { x: 340, y: 20, vx: 100, vy: -100 })
  s.step(0.1)
  expect(p.x).toBe(FIELD_W - 17)
  expect(p.y).toBe(17)
  expect(p.vx).toBe(-100)
  expect(p.vy).toBe(100)
})
test('time advances with each step', () => {
  const s = createShift(quiet(), mulberry32(1))
  s.step(0.05)
  s.step(0.05)
  expect(s.state.time).toBeCloseTo(0.1)
})
test('nothing happens once the shift is over', () => {
  const s = createShift(quiet(), mulberry32(1))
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
  const s = createShift(quiet(), mulberry32(1))
  s.state.energy = 1
  s.tap(10, 10)
  expect(s.state.over).toBe(true)
  expect(s.state.energy).toBe(0)
})
test('helpers fire once per interval each', () => {
  const s = createShift(quiet({ helperCount: 2, helperInterval: 1, helperPowerFraction: 0.5, wrapPower: 2, drainPerSec: 0 }), mulberry32(1))
  const p = place(s)
  p.wrapNeeded = 1000
  for (let i = 0; i < 103; i++) s.step(0.1)
  expect(p.wrap).toBe(20)
})
test('same seed gives the same shift', () => {
  const run = () => {
    const s = createShift(stats({ helperCount: 1, critChance: 0.3, caneChance: 0.2 }), mulberry32(42))
    for (let i = 0; i < 100; i++) {
      s.step(0.05)
      if (i % 3 === 0) s.tap(60 + (i * 37) % 240, 60 + (i * 53) % 440)
    }
    return s.state
  }
  expect(run()).toEqual(run())
})
