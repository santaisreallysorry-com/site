import { test, expect } from 'vitest'
import { buy, canBuy, costOf, isVisible, levelOf } from './economy'
import type { SaveData } from './types'

const base = (): SaveData => ({
  version: 1,
  cheer: 0,
  canes: 0,
  levels: {},
  won: false,
  stats: { shifts: 0, wrapped: 0, cheerEarned: 0, playSeconds: 0 },
})

test('cost grows per level', () => {
  expect(costOf('sharperScissors', 0)).toBe(10)
  expect(costOf('sharperScissors', 1)).toBe(28)
})

test('buy deducts and raises level', () => {
  const s = buy({ ...base(), cheer: 10 }, 'sharperScissors')
  expect(s.cheer).toBe(0)
  expect(s.levels.sharperScissors).toBe(1)
})

test('buy does not mutate the original save', () => {
  const s = { ...base(), cheer: 10 }
  const next = buy(s, 'sharperScissors')
  expect(next).not.toBe(s)
  expect(s.cheer).toBe(10)
  expect(s.levels).toEqual({})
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
  const s = buy({ ...base(), canes: 12, levels: { widerTable: 1, echoWrap: 1 } }, 'longArms')
  expect(s.canes).toBe(0)
  expect(s.levels.longArms).toBe(1)
})

test('cane nodes cannot be bought with cheer', () => {
  const s = { ...base(), cheer: 1e9, levels: { widerTable: 1, echoWrap: 1 } }
  expect(canBuy(s, 'longArms')).toBe(false)
})

test('reindeerReady is visible with one requirement and buyable only with all', () => {
  const s = { ...base(), cheer: 1e9, levels: { stickyTape: 1 } }
  expect(isVisible(s.levels, 'reindeerReady')).toBe(true)
  expect(canBuy(s, 'reindeerReady')).toBe(false)
  const all = {
    ...base(),
    cheer: 1e9,
    levels: { stickyTape: 1, widerTable: 1, biggerMug: 1, giftTags: 1, helperElf: 1 },
  }
  expect(canBuy(all, 'reindeerReady')).toBe(true)
})

test('workshopKey is always owned', () => {
  expect(levelOf({}, 'workshopKey')).toBe(1)
  expect(levelOf({}, 'sharperScissors')).toBe(0)
  expect(isVisible({}, 'workshopKey')).toBe(true)
  expect(isVisible({}, 'sharperScissors')).toBe(true)
  expect(isVisible({}, 'stickyTape')).toBe(false)
  expect(canBuy({ ...base(), cheer: 1e9 }, 'workshopKey')).toBe(false)
})
