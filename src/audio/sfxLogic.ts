export type Priority = 0 | 1 | 2

export interface Note {
  step: number
  at: number
  dur: number
}

export const MAX_VOICES = 40

const C5 = 523.25
const PENTATONIC = [0, 2, 4, 7, 9]

export const clamp01 = (x: number): number => (x > 0 ? Math.min(x, 1) : 0)

export function ladderHz(step: number): number {
  const octave = Math.floor(step / PENTATONIC.length)
  return C5 * 2 ** (octave + PENTATONIC[step - octave * PENTATONIC.length] / 12)
}

export function jitter(hz: number, cents: number, roll: number): number {
  return hz * 2 ** (((clamp01(roll) * 2 - 1) * cents) / 1200)
}

export function wrapTickHz(progress: number): number {
  return ladderHz(5) * 2 ** clamp01(progress)
}

export function stageHz(stage: number): number {
  const s = Number.isFinite(stage) ? Math.min(7, Math.max(1, Math.round(stage))) : 1
  return ladderHz(s + 2)
}

export function popWeight(size: number): number {
  return clamp01((size - 46) / 54)
}

export function popHz(size: number): number {
  return ladderHz(10 - Math.round(popWeight(size) * 7))
}

export function popBoost(skipped: number): number {
  return 1 + 0.08 * Math.min(4, Math.max(0, skipped))
}

export function critSteps(roll: number): number[] {
  const base = 10 + Math.min(2, Math.floor(clamp01(roll) * 3))
  return [base, base + 2, base + 1, base + 3]
}

export const CANE_STEPS: readonly number[] = [12, 14]

export const BUY_STEPS: readonly number[] = [11, 13]

export const WIN_FIGURE: readonly Note[] = [
  { step: 0, at: 0, dur: 0.16 },
  { step: 2, at: 0.12, dur: 0.16 },
  { step: 3, at: 0.24, dur: 0.16 },
  { step: 4, at: 0.36, dur: 0.2 },
  { step: 5, at: 0.52, dur: 0.8 },
  { step: 7, at: 0.52, dur: 0.8 },
  { step: 8, at: 0.52, dur: 0.8 },
]

export const WIN_SPARKLE: readonly Note[] = [
  { step: 12, at: 0.66, dur: 0.2 },
  { step: 14, at: 0.73, dur: 0.2 },
  { step: 13, at: 0.8, dur: 0.2 },
  { step: 15, at: 0.87, dur: 0.3 },
]

export type Gate = (now: number) => number | null

export function createGate(gap: number): Gate {
  let last = -Infinity
  let skipped = 0
  return (now) => {
    if (now >= last && now - last < gap) {
      skipped += 1
      return null
    }
    const passed = skipped
    last = now
    skipped = 0
    return passed
  }
}

export function voiceBudget(priority: Priority, cap: number): number {
  if (priority === 2) return Infinity
  return priority === 1 ? cap : Math.floor(cap * 0.6)
}

export interface VoicePool {
  active(now: number): number
  add(until: number, cost: number): void
}

export function createVoicePool(): VoicePool {
  const ends: number[] = []
  return {
    active(now) {
      let kept = 0
      for (let i = 0; i < ends.length; i += 1) {
        if (ends[i] > now) ends[kept++] = ends[i]
      }
      ends.length = kept
      return kept
    },
    add(until, cost) {
      for (let i = 0; i < cost; i += 1) ends.push(until)
    },
  }
}

export function contextReady(state: string, sinceResume: number): boolean {
  return state === 'running' || (state !== 'closed' && sinceResume >= 0 && sinceResume < 0.5)
}
