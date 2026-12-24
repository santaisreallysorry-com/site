import { test, expect } from 'vitest'
import { UPGRADES, UPGRADE_BY_ID } from './upgrades'

test('33 nodes, unique ids and positions, valid requirements', () => {
  expect(UPGRADES).toHaveLength(33)
  expect(new Set(UPGRADES.map(u => u.id)).size).toBe(33)
  expect(new Set(UPGRADES.map(u => `${u.x},${u.y}`)).size).toBe(33)
  for (const u of UPGRADES) for (const r of u.requires) expect(UPGRADE_BY_ID[r]).toBeDefined()
})

test('lookup returns the matching node', () => {
  for (const u of UPGRADES) expect(UPGRADE_BY_ID[u.id]).toBe(u)
})

test('every node has a description and sane numbers', () => {
  for (const u of UPGRADES) {
    expect(u.description.length).toBeGreaterThan(0)
    expect(u.maxLevel).toBeGreaterThanOrEqual(1)
    expect(u.costGrowth).toBeGreaterThanOrEqual(1)
    expect(u.baseCost).toBeGreaterThanOrEqual(0)
  }
})

test('only the root has no requirements', () => {
  expect(UPGRADES.filter(u => u.requires.length === 0).map(u => u.id)).toEqual(['workshopKey'])
})

test('cane nodes match the table', () => {
  const caneIds = UPGRADES.filter(u => u.currency === 'canes').map(u => u.id).sort()
  expect(caneIds).toEqual(
    ['chainRibbons', 'helperElf', 'longArms', 'nightShift', 'quickHands', 'ribbonBurst', 'strongHelpers'].sort(),
  )
})
