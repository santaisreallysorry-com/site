import { test, expect, beforeEach } from 'vitest'
import { SAVE_KEY, clearSave, loadSave, newSave, writeSave } from './save'
import type { SaveData } from './types'

beforeEach(() => {
  const data = new Map<string, string>()
  const stub = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, String(value))
    },
    removeItem: (key: string) => {
      data.delete(key)
    },
    clear: () => data.clear(),
    key: (index: number) => [...data.keys()][index] ?? null,
    get length() {
      return data.size
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: stub,
    configurable: true,
    writable: true,
  })
})

test('newSave is an empty game', () => {
  expect(newSave()).toEqual({
    version: 1,
    cheer: 0,
    canes: 0,
    levels: {},
    won: false,
    stats: { shifts: 0, wrapped: 0, cheerEarned: 0, playSeconds: 0 },
  })
})

test('no save gives a new game', () => {
  expect(loadSave()).toEqual(newSave())
})

test('round trip', () => {
  const s: SaveData = { ...newSave(), cheer: 42, levels: { biggerMug: 2 } }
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

test('non-numeric currency gives a new game', () => {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, cheer: 'lots', canes: 1 }))
  expect(loadSave()).toEqual(newSave())
  localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, cheer: 5, canes: null }))
  expect(loadSave()).toEqual(newSave())
})

test('missing fields are filled in', () => {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, cheer: 5, canes: 1 }))
  expect(loadSave()).toEqual({ ...newSave(), cheer: 5, canes: 1 })
})

test('partial stats are filled in', () => {
  localStorage.setItem(
    SAVE_KEY,
    JSON.stringify({ version: 1, cheer: 5, canes: 1, won: true, stats: { shifts: 3 } }),
  )
  expect(loadSave()).toEqual({
    ...newSave(),
    cheer: 5,
    canes: 1,
    won: true,
    stats: { shifts: 3, wrapped: 0, cheerEarned: 0, playSeconds: 0 },
  })
})

test('clearSave removes it', () => {
  writeSave({ ...newSave(), cheer: 9 })
  clearSave()
  expect(loadSave()).toEqual(newSave())
})

test('missing storage never throws', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: undefined,
    configurable: true,
    writable: true,
  })
  expect(loadSave()).toEqual(newSave())
  expect(() => writeSave({ ...newSave(), cheer: 9 })).not.toThrow()
  expect(() => clearSave()).not.toThrow()
})

test('failing storage never throws', () => {
  const broken = {
    getItem: () => {
      throw new Error('denied')
    },
    setItem: () => {
      throw new Error('full')
    },
    removeItem: () => {
      throw new Error('denied')
    },
  }
  Object.defineProperty(globalThis, 'localStorage', {
    value: broken,
    configurable: true,
    writable: true,
  })
  expect(loadSave()).toEqual(newSave())
  expect(() => writeSave({ ...newSave(), cheer: 9 })).not.toThrow()
  expect(() => clearSave()).not.toThrow()
})
