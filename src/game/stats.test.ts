import { test, expect } from 'vitest'
import { computeStats } from './stats'
import { BASE_STATS } from './data/baseStats'
import { UPGRADES } from './data/upgrades'

test('no upgrades gives base stats', () => {
  expect(computeStats({})).toEqual(BASE_STATS)
})

test('scissors and tape combine', () => {
  expect(computeStats({ sharperScissors: 4, stickyTape: 5 }).wrapPower).toBeCloseTo(10)
})

test('sugar rush restores energy per level', () => {
  expect(computeStats({ sugarRush: 3 }).energyOnWrap).toBe(1.5)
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

test('table stats use the level as an index', () => {
  expect(computeStats({ secondWind: 2 }).secondWindFraction).toBe(0.5)
  expect(computeStats({ paperSpill: 2 }).spillFraction).toBe(0.35)
  expect(computeStats({ echoWrap: 3 }).echoFraction).toBe(0.7)
  expect(computeStats({ ribbonBurst: 4 }).ribbonFraction).toBe(0.09)
})

test('levels beyond the max are treated as the max', () => {
  const over = Object.fromEntries(UPGRADES.map(u => [u.id, u.maxLevel + 50]))
  const max = Object.fromEntries(UPGRADES.map(u => [u.id, u.maxLevel]))
  const s = computeStats(over)
  expect(s).toEqual(computeStats(max))
  expect(s.secondWindFraction).toBe(0.5)
  expect(s.spillFraction).toBe(0.5)
  expect(s.echoFraction).toBe(0.7)
  expect(s.ribbonFraction).toBe(0.09)
})

test('every stat is a finite number at max levels', () => {
  const all = Object.fromEntries(UPGRADES.map(u => [u.id, u.maxLevel]))
  const { kindWeights, ...rest } = computeStats(all)
  for (const v of [...Object.values(rest), ...Object.values(kindWeights)]) {
    expect(Number.isFinite(v)).toBe(true)
  }
  expect(kindWeights).toEqual({ small: 10, medium: 6, large: 3, golden: 0.3 * 3, cocoa: 0.6, awkward: 0.4 })
})

test('rush seconds pass through from the base stats at any level', () => {
  const all = Object.fromEntries(UPGRADES.map(u => [u.id, u.maxLevel]))
  expect(computeStats({}).rushSeconds).toBe(BASE_STATS.rushSeconds)
  expect(computeStats(all).rushSeconds).toBe(BASE_STATS.rushSeconds)
  expect(BASE_STATS.rushSeconds).toBeGreaterThan(0)
})

test('chaos ramp and drain exponent pass through from the base stats at any level', () => {
  const all = Object.fromEntries(UPGRADES.map(u => [u.id, u.maxLevel]))
  for (const s of [computeStats({}), computeStats(all)]) {
    expect(s.chaosRamp).toBe(BASE_STATS.chaosRamp)
    expect(s.drainExponent).toBe(BASE_STATS.drainExponent)
  }
  expect(BASE_STATS.chaosRamp).toBeGreaterThan(0)
  expect(BASE_STATS.drainExponent).toBeGreaterThan(1)
})

test('bigger floor adds a tenth of the base floor limit per level', () => {
  expect(computeStats({ biggerFloor: 1 }).fieldCap).toBeCloseTo(BASE_STATS.fieldCap * 1.1)
  expect(computeStats({ biggerFloor: 5 }).fieldCap).toBeCloseTo(BASE_STATS.fieldCap * 1.5)
})

test('faster conveyor shortens the base spawn interval', () => {
  expect(computeStats({ fasterConveyor: 2 }).spawnInterval).toBeCloseTo(BASE_STATS.spawnInterval * 0.81)
})
