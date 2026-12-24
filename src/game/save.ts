import type { SaveData } from './types'

export const SAVE_KEY = 'tinsel-rush-save'

export function newSave(): SaveData {
  throw new Error('not implemented')
}

export function loadSave(): SaveData {
  throw new Error('not implemented')
}

export function writeSave(save: SaveData): void {
  throw new Error('not implemented')
}

export function clearSave(): void {
  throw new Error('not implemented')
}
