import { describe, expect, test } from 'vitest'
import {
  BUY_STEPS,
  CANE_STEPS,
  MAX_VOICES,
  WIN_FIGURE,
  WIN_SPARKLE,
  clamp01,
  contextReady,
  createGate,
  createVoicePool,
  critSteps,
  jitter,
  ladderHz,
  popBoost,
  popHz,
  popWeight,
  stageHz,
  voiceBudget,
  wrapTickHz,
} from './sfxLogic'

describe('clamp01', () => {
  test('clamps and treats junk as zero', () => {
    expect(clamp01(-1)).toBe(0)
    expect(clamp01(0.25)).toBe(0.25)
    expect(clamp01(7)).toBe(1)
    expect(clamp01(Number.NaN)).toBe(0)
    expect(clamp01(Number.POSITIVE_INFINITY)).toBe(1)
  })
})

describe('ladderHz', () => {
  test('walks a major pentatonic scale from C5', () => {
    expect(ladderHz(0)).toBeCloseTo(523.25, 2)
    expect(ladderHz(3)).toBeCloseTo(783.99, 1)
    expect(ladderHz(5)).toBeCloseTo(1046.5, 2)
    expect(ladderHz(10)).toBeCloseTo(2093, 1)
  })

  test('always rises', () => {
    for (let step = -5; step < 20; step += 1) expect(ladderHz(step + 1)).toBeGreaterThan(ladderHz(step))
  })
})

describe('jitter', () => {
  test('stays within the given cents either way', () => {
    expect(jitter(1000, 50, 0.5)).toBeCloseTo(1000, 6)
    expect(jitter(1000, 100, 1)).toBeCloseTo(1000 * 2 ** (1 / 12), 6)
    expect(jitter(1000, 100, 0)).toBeCloseTo(1000 / 2 ** (1 / 12), 6)
    expect(jitter(1000, 100, 4)).toBeCloseTo(1000 * 2 ** (1 / 12), 6)
  })
})

describe('wrapTickHz', () => {
  test('rises an octave with progress and clamps', () => {
    expect(wrapTickHz(0)).toBeCloseTo(1046.5, 2)
    expect(wrapTickHz(1)).toBeCloseTo(2093, 2)
    expect(wrapTickHz(0.5)).toBeGreaterThan(wrapTickHz(0.25))
    expect(wrapTickHz(-3)).toBe(wrapTickHz(0))
    expect(wrapTickHz(9)).toBe(wrapTickHz(1))
    expect(wrapTickHz(Number.NaN)).toBe(wrapTickHz(0))
  })
})

describe('stageHz', () => {
  test('is higher for each later stage', () => {
    for (let stage = 1; stage < 7; stage += 1) expect(stageHz(stage + 1)).toBeGreaterThan(stageHz(stage))
  })

  test('clamps out of range and junk stages', () => {
    expect(stageHz(0)).toBe(stageHz(1))
    expect(stageHz(40)).toBe(stageHz(7))
    expect(stageHz(Number.NaN)).toBe(stageHz(1))
    expect(Number.isFinite(stageHz(Number.POSITIVE_INFINITY))).toBe(true)
  })
})

describe('pop notes', () => {
  test('weight runs 0..1 across the size range', () => {
    expect(popWeight(46)).toBe(0)
    expect(popWeight(100)).toBe(1)
    expect(popWeight(73)).toBeCloseTo(0.5, 6)
    expect(popWeight(10)).toBe(0)
    expect(popWeight(500)).toBe(1)
    expect(popWeight(Number.NaN)).toBe(0)
  })

  test('bigger presents never sound higher, and the ends differ', () => {
    for (let size = 46; size < 100; size += 1) expect(popHz(size + 1)).toBeLessThanOrEqual(popHz(size))
    expect(popHz(100)).toBeLessThan(popHz(46) / 2)
    expect(popHz(100)).toBeCloseTo(ladderHz(3), 6)
    expect(popHz(46)).toBeCloseTo(ladderHz(10), 6)
  })

  test('skipped pops make the next one a little louder, up to a limit', () => {
    expect(popBoost(0)).toBe(1)
    expect(popBoost(1)).toBeGreaterThan(1)
    expect(popBoost(2)).toBeGreaterThan(popBoost(1))
    expect(popBoost(400)).toBe(popBoost(4))
    expect(popBoost(400)).toBeLessThan(1.5)
    expect(popBoost(-2)).toBe(1)
  })
})

describe('note tables', () => {
  test('crit sparkle is four distinct high notes for any roll', () => {
    for (const roll of [0, 0.2, 0.5, 0.99, 1, 5, Number.NaN]) {
      const steps = critSteps(roll)
      expect(steps).toHaveLength(4)
      expect(new Set(steps).size).toBe(4)
      for (const step of steps) expect(ladderHz(step)).toBeGreaterThan(2000)
      expect(steps[3]).toBeGreaterThan(steps[0])
    }
  })

  test('cane and buy are two rising notes', () => {
    expect(CANE_STEPS).toHaveLength(2)
    expect(CANE_STEPS[1]).toBeGreaterThan(CANE_STEPS[0])
    expect(BUY_STEPS).toHaveLength(2)
    expect(BUY_STEPS[1]).toBeGreaterThan(BUY_STEPS[0])
  })

  test('win fanfare is a short figure that only rises', () => {
    const starts = [...new Set(WIN_FIGURE.map((note) => note.at))]
    expect(starts.length).toBeGreaterThanOrEqual(4)
    expect(starts.length).toBeLessThanOrEqual(8)
    let highest = -Infinity
    for (const at of starts) {
      const lowest = Math.min(...WIN_FIGURE.filter((note) => note.at === at).map((note) => note.step))
      expect(lowest).toBeGreaterThan(highest)
      highest = lowest
    }
    const end = Math.max(...[...WIN_FIGURE, ...WIN_SPARKLE].map((note) => note.at + note.dur))
    expect(end).toBeLessThan(1.5)
  })
})

describe('createGate', () => {
  test('lets the first call through and blocks calls inside the gap', () => {
    const gate = createGate(0.05)
    expect(gate(10)).toBe(0)
    expect(gate(10.01)).toBeNull()
    expect(gate(10.049)).toBeNull()
    expect(gate(10.051)).toBe(2)
    expect(gate(10.2)).toBe(0)
  })

  test('counts skipped calls since the last one that passed', () => {
    const gate = createGate(1)
    gate(0)
    for (let i = 1; i <= 7; i += 1) expect(gate(i / 10)).toBeNull()
    expect(gate(1)).toBe(7)
    expect(gate(2)).toBe(0)
  })

  test('recovers if the clock goes backwards', () => {
    const gate = createGate(0.05)
    expect(gate(100)).toBe(0)
    expect(gate(3)).toBe(0)
    expect(gate(3.01)).toBeNull()
  })

  test('thirty calls a second through a 50 ms gate pass at most twenty', () => {
    const gate = createGate(0.05)
    let passed = 0
    for (let i = 0; i < 30; i += 1) if (gate(i / 30) !== null) passed += 1
    expect(passed).toBeGreaterThan(10)
    expect(passed).toBeLessThanOrEqual(20)
  })
})

describe('voice pool', () => {
  test('counts voices until they end', () => {
    const pool = createVoicePool()
    expect(pool.active(0)).toBe(0)
    pool.add(1, 3)
    pool.add(2, 2)
    expect(pool.active(0.5)).toBe(5)
    expect(pool.active(1)).toBe(2)
    expect(pool.active(1.5)).toBe(2)
    expect(pool.active(2)).toBe(0)
    pool.add(3, 1)
    expect(pool.active(2.5)).toBe(1)
  })

  test('budget shrinks for low priority and is unlimited for the highest', () => {
    expect(voiceBudget(0, MAX_VOICES)).toBeLessThan(voiceBudget(1, MAX_VOICES))
    expect(voiceBudget(1, MAX_VOICES)).toBe(MAX_VOICES)
    expect(voiceBudget(2, MAX_VOICES)).toBe(Infinity)
    expect(voiceBudget(0, 10)).toBe(6)
  })
})

describe('contextReady', () => {
  test('plays when running, or just after a resume was asked for', () => {
    expect(contextReady('running', Infinity)).toBe(true)
    expect(contextReady('suspended', 0.1)).toBe(true)
    expect(contextReady('interrupted', 0.1)).toBe(true)
    expect(contextReady('suspended', 2)).toBe(false)
    expect(contextReady('suspended', Infinity)).toBe(false)
    expect(contextReady('closed', 0.1)).toBe(false)
  })
})
