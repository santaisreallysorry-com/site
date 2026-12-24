import { UPGRADE_BY_ID } from './data/upgrades'
import type { Levels, SaveData, UpgradeId } from './types'

export function levelOf(levels: Levels, id: UpgradeId): number {
  if (id === 'workshopKey') return 1
  return levels[id] ?? 0
}

export function costOf(id: UpgradeId, level: number): number {
  const def = UPGRADE_BY_ID[id]
  return Math.round(def.baseCost * def.costGrowth ** level)
}

export function isVisible(levels: Levels, id: UpgradeId): boolean {
  const { requires } = UPGRADE_BY_ID[id]
  return requires.length === 0 || requires.some(r => levelOf(levels, r) >= 1)
}

export function canBuy(save: SaveData, id: UpgradeId): boolean {
  const def = UPGRADE_BY_ID[id]
  const level = levelOf(save.levels, id)
  if (level >= def.maxLevel) return false
  if (!def.requires.every(r => levelOf(save.levels, r) >= 1)) return false
  return save[def.currency] >= costOf(id, level)
}

export function buy(save: SaveData, id: UpgradeId): SaveData {
  if (!canBuy(save, id)) return save
  const def = UPGRADE_BY_ID[id]
  const level = levelOf(save.levels, id)
  return {
    ...save,
    [def.currency]: save[def.currency] - costOf(id, level),
    levels: { ...save.levels, [id]: level + 1 },
  }
}
