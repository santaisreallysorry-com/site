import type { WinRecord } from '../game/types'

export const HISTORY_KEY = 'tinsel-rush-checked'

export interface CheckedEntry {
  code: string
  record: WinRecord
  at: number
}

function isEntry(value: unknown): value is CheckedEntry {
  if (typeof value !== 'object' || value === null) return false
  const entry = value as Partial<CheckedEntry>
  const record = entry.record
  return (
    typeof entry.code === 'string' &&
    typeof entry.at === 'number' &&
    typeof record === 'object' &&
    record !== null &&
    typeof record.shifts === 'number' &&
    typeof record.wrapped === 'number' &&
    typeof record.seconds === 'number'
  )
}

export function loadHistory(): CheckedEntry[] {
  try {
    const data: unknown = JSON.parse(globalThis.localStorage.getItem(HISTORY_KEY) ?? '[]')
    return Array.isArray(data) ? data.filter(isEntry) : []
  } catch {
    return []
  }
}

export function saveHistory(entries: CheckedEntry[]): void {
  try {
    globalThis.localStorage.setItem(HISTORY_KEY, JSON.stringify(entries))
  } catch {
    return
  }
}

export function addToHistory(entries: CheckedEntry[], entry: CheckedEntry): CheckedEntry[] {
  if (entries.some((e) => e.code === entry.code)) return entries
  return [...entries, entry].sort((a, b) => a.record.seconds - b.record.seconds)
}
