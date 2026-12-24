import type { Levels, SaveData, WinRecord } from './types'

export const SAVE_KEY = 'tinsel-rush-save'

export function newSave(): SaveData {
  return {
    version: 1,
    cheer: 0,
    canes: 0,
    levels: {},
    won: false,
    stats: { shifts: 0, wrapped: 0, cheerEarned: 0, playSeconds: 0 },
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function readLevels(value: unknown): Levels {
  if (!isRecord(value)) return {}
  const levels: Record<string, number> = {}
  for (const [id, level] of Object.entries(value)) {
    if (isNumber(level)) levels[id] = level
  }
  return levels as Levels
}

function readStats(value: unknown, fallback: SaveData['stats']): SaveData['stats'] {
  if (!isRecord(value)) return fallback
  return {
    shifts: isNumber(value.shifts) ? value.shifts : fallback.shifts,
    wrapped: isNumber(value.wrapped) ? value.wrapped : fallback.wrapped,
    cheerEarned: isNumber(value.cheerEarned) ? value.cheerEarned : fallback.cheerEarned,
    playSeconds: isNumber(value.playSeconds) ? value.playSeconds : fallback.playSeconds,
  }
}

function readWin(value: unknown): WinRecord | undefined {
  if (!isRecord(value)) return undefined
  if (!isNumber(value.shifts) || !isNumber(value.wrapped) || !isNumber(value.seconds)) return undefined
  return { shifts: value.shifts, wrapped: value.wrapped, seconds: value.seconds }
}

export function loadSave(): SaveData {
  const fresh = newSave()
  try {
    const raw = globalThis.localStorage.getItem(SAVE_KEY)
    if (!raw) return fresh
    const data: unknown = JSON.parse(raw)
    if (!isRecord(data)) return fresh
    if (data.version !== 1) return fresh
    if (!isNumber(data.cheer) || !isNumber(data.canes)) return fresh
    const save: SaveData = {
      version: 1,
      cheer: data.cheer,
      canes: data.canes,
      levels: readLevels(data.levels),
      won: data.won === true,
      stats: readStats(data.stats, fresh.stats),
    }
    const win = readWin(data.win)
    if (win) save.win = win
    if (data.introSeen === true) save.introSeen = true
    return save
  } catch {
    return fresh
  }
}

export function writeSave(save: SaveData): void {
  try {
    globalThis.localStorage.setItem(SAVE_KEY, JSON.stringify(save))
  } catch {
    return
  }
}

export function clearSave(): void {
  try {
    globalThis.localStorage.removeItem(SAVE_KEY)
  } catch {
    return
  }
}
