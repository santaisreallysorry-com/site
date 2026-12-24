import { describe, expect, test } from 'vitest'
import { mulberry32 } from '../../game/rng'
import {
  EMPTY_CAST,
  MAX_SCALE,
  MAX_VISIT_QUIPS,
  MIN_VISIT_QUIPS,
  drawScene,
  sceneFits,
  sceneScale,
  shuffle,
  stepCast,
  type CastScene,
  type CastState,
  type SceneLayout,
} from './cast'
import { SCENES } from './scenes'

const CAST: CastScene[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => ({ id, quips: 5 }))

function visits(scenes: readonly CastScene[], seed: number, steps: number, start = EMPTY_CAST) {
  const rng = mulberry32(seed)
  const order: string[] = []
  const quips: number[][] = []
  let state: CastState = start
  for (let i = 0; i < steps; i++) {
    const next = stepCast(state, scenes, rng)
    if (next.scene !== state.scene || next.left > state.left) {
      order.push(next.scene ?? '')
      quips.push([])
    }
    quips[quips.length - 1].push(next.quip)
    state = next
  }
  return { order, quips, state }
}

describe('shuffle', () => {
  test('keeps every item exactly once', () => {
    const rng = mulberry32(7)
    for (let i = 0; i < 50; i++) {
      expect(shuffle(['a', 'b', 'c', 'd', 'e'], rng).sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
    }
  })

  test('survives a generator that returns 1', () => {
    expect(shuffle([1, 2, 3], () => 1).sort()).toEqual([1, 2, 3])
  })
})

describe('drawScene', () => {
  test('returns nothing when no scene is available', () => {
    expect(drawScene(['a'], [], 'a', Math.random)).toEqual({ scene: null, queue: [] })
  })

  test('takes from the queue in order and drops scenes that no longer fit', () => {
    const rng = mulberry32(1)
    expect(drawScene(['x', 'b', 'c'], ['a', 'b', 'c'], 'a', rng)).toEqual({ scene: 'b', queue: ['c'] })
  })

  test('never starts a new round with the scene just shown', () => {
    for (let seed = 0; seed < 300; seed++) {
      const draw = drawScene([], ['a', 'b', 'c'], 'b', mulberry32(seed))
      expect(draw.scene).not.toBe('b')
      expect([draw.scene, ...draw.queue].sort()).toEqual(['a', 'b', 'c'])
    }
  })

  test('repeats only when a single scene fits', () => {
    expect(drawScene([], ['a'], 'a', mulberry32(3))).toEqual({ scene: 'a', queue: [] })
  })
})

describe('stepCast', () => {
  test('shows every scene once per round and never the same scene twice running', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { order } = visits(CAST, seed, 400)
      expect(order.length).toBeGreaterThan(CAST.length * 3)
      for (let i = 1; i < order.length; i++) expect(order[i]).not.toBe(order[i - 1])
      const rounds = Math.floor(order.length / CAST.length)
      for (let round = 0; round < rounds; round++) {
        const slice = order.slice(round * CAST.length, (round + 1) * CAST.length)
        expect(slice.slice().sort()).toEqual(CAST.map((scene) => scene.id))
      }
    }
  })

  test('each visit shows three or four different quips in sequence', () => {
    const { quips } = visits(CAST, 11, 300)
    for (const run of quips.slice(0, -1)) {
      expect(run.length).toBeGreaterThanOrEqual(MIN_VISIT_QUIPS)
      expect(run.length).toBeLessThanOrEqual(MAX_VISIT_QUIPS)
      expect(new Set(run).size).toBe(run.length)
      for (let i = 1; i < run.length; i++) expect(run[i]).toBe((run[i - 1] + 1) % 5)
    }
  })

  test('leaves at once when the current scene stops fitting', () => {
    const rng = mulberry32(5)
    let state = stepCast(EMPTY_CAST, CAST, rng)
    const shown = state.scene
    const rest = CAST.filter((scene) => scene.id !== shown)
    state = stepCast(state, rest, rng)
    expect(state.scene).not.toBe(shown)
    expect(rest.map((scene) => scene.id)).toContain(state.scene)
    for (let i = 0; i < 100; i++) {
      state = stepCast(state, rest, rng)
      expect(state.scene).not.toBe(shown)
    }
  })

  test('cycles quips on a lone scene and clears when nothing fits', () => {
    const solo = [{ id: 'only', quips: 4 }]
    const { order, state } = visits(solo, 2, 30)
    expect(new Set(order)).toEqual(new Set(['only']))
    expect(stepCast(state, [], mulberry32(1))).toEqual(EMPTY_CAST)
  })
})

describe('sceneScale', () => {
  const side: SceneLayout = { tall: 64, width: 130, bubbleX: 40, bubbleY: 35, minScale: 0.55 }
  const top: SceneLayout = { tall: 64, width: 110, bubbleX: 20, bubbleY: 65, minScale: 0.62 }

  test('is capped and shrinks with the panel', () => {
    expect(sceneScale(side, 136, 108)).toBe(MAX_SCALE)
    expect(sceneScale(side, 136, 46)).toBeCloseTo(20 / 35, 5)
    expect(sceneScale(side, 136, 60)).toBeCloseTo(53 / 64, 5)
    expect(sceneScale(side, 60, 108)).toBeCloseTo(52 / 130, 5)
    expect(sceneScale(side, 0, 0)).toBe(0)
  })

  test('skips scenes that need more height than there is', () => {
    expect(sceneFits(side, 136, 46)).toBe(true)
    expect(sceneFits(top, 136, 46)).toBe(false)
    expect(sceneFits(top, 136, 54)).toBe(false)
    expect(sceneFits(top, 136, 69)).toBe(true)
  })
})

describe('the cast', () => {
  test('has at least eight scenes with unique ids', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(8)
    expect(new Set(SCENES.map((scene) => scene.id)).size).toBe(SCENES.length)
  })

  test('gives every scene at least four short quips of its own', () => {
    const seen = new Set<string>()
    for (const scene of SCENES) {
      expect(scene.quips.length).toBeGreaterThanOrEqual(4)
      for (const quip of scene.quips) {
        expect(quip.length).toBeGreaterThan(0)
        expect(quip.length).toBeLessThanOrEqual(16)
        expect(seen.has(quip)).toBe(false)
        seen.add(quip)
      }
    }
  })

  test('always has something to show at the smallest panel and more when taller', () => {
    const small = SCENES.filter((scene) => sceneFits(scene.layout, 136, 46))
    const tall = SCENES.filter((scene) => sceneFits(scene.layout, 136, 95))
    expect(small.length).toBeGreaterThanOrEqual(8)
    expect(tall.length).toBe(SCENES.length)
  })
})
