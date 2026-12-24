import type { Levels, SaveData, UpgradeId } from './types'

export function levelOf(levels: Levels, id: UpgradeId): number {
  throw new Error('not implemented')
}

export function costOf(id: UpgradeId, level: number): number {
  throw new Error('not implemented')
}

export function isVisible(levels: Levels, id: UpgradeId): boolean {
  throw new Error('not implemented')
}

export function canBuy(save: SaveData, id: UpgradeId): boolean {
  throw new Error('not implemented')
}

export function buy(save: SaveData, id: UpgradeId): SaveData {
  throw new Error('not implemented')
}
