import { expect, test, vi } from 'vitest'
import { MUTE_KEY, createSfx, sfx, type MuteStorage, type Sfx } from './sfx'

function fireAll(target: Sfx) {
  target.click()
  target.miss()
  target.wrap(0.5)
  target.stage(3)
  target.crit()
  target.pop(70)
  target.energy()
  target.cane()
  target.exhausted()
  target.buy()
  target.win()
}

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  let reads = 0
  const storage: MuteStorage = {
    getItem(key) {
      reads += 1
      return data.get(key) ?? null
    },
    setItem(key, value) {
      data.set(key, value)
    },
  }
  return { storage, data, reads: () => reads }
}

function fakeContext() {
  const made = { contexts: 0, sources: 0, resumes: 0, starts: [] as number[] }
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    cancelScheduledValues() {},
  })
  const node = () => ({
    type: '',
    buffer: null,
    loop: false,
    gain: param(),
    frequency: param(),
    Q: param(),
    threshold: param(),
    knee: param(),
    ratio: param(),
    attack: param(),
    release: param(),
    connect() {},
    start(at: number) {
      made.starts.push(at)
    },
    stop() {},
  })
  const source = () => {
    made.sources += 1
    return node()
  }
  const ctx = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 8000,
    destination: node(),
    createGain: node,
    createBiquadFilter: node,
    createDynamicsCompressor: node,
    createOscillator: source,
    createBufferSource: source,
    createBuffer: (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }),
    resume() {
      made.resumes += 1
      ctx.state = 'running'
      return Promise.resolve()
    },
  }
  const context = () => {
    made.contexts += 1
    return ctx as unknown as BaseAudioContext
  }
  return { context, made, ctx }
}

test('the shared instance is safe without a browser, before and after unlock', () => {
  expect(() => {
    fireAll(sfx)
    sfx.unlock()
    sfx.unlock()
    fireAll(sfx)
    sfx.setMuted(true)
    fireAll(sfx)
    sfx.setMuted(false)
    fireAll(sfx)
  }).not.toThrow()
  expect(typeof sfx.isMuted()).toBe('boolean')
})

test('nothing is created until unlock, and only one context is ever made', () => {
  const { context, made } = fakeContext()
  const engine = createSfx({ context, storage: null })
  fireAll(engine)
  expect(made.contexts).toBe(0)
  expect(engine.context()).toBeNull()
  engine.unlock()
  engine.unlock()
  engine.unlock()
  expect(made.contexts).toBe(1)
  expect(made.resumes).toBe(1)
  expect(made.sources).toBe(0)
  fireAll(engine)
  expect(made.sources).toBeGreaterThan(20)
  expect(engine.fault()).toBeNull()
})

test('a context that cannot be created is not retried', () => {
  let attempts = 0
  const engine = createSfx({
    storage: null,
    context: () => {
      attempts += 1
      throw new Error('no audio')
    },
  })
  engine.unlock()
  engine.unlock()
  expect(() => fireAll(engine)).not.toThrow()
  expect(attempts).toBe(1)
  const none = createSfx({ storage: null, context: () => null })
  none.unlock()
  expect(() => fireAll(none)).not.toThrow()
  expect(none.context()).toBeNull()
})

test('sounds are skipped while the context is suspended and no resume is pending', () => {
  const { context, made, ctx } = fakeContext()
  let now = 0
  const spy = vi.spyOn(performance, 'now').mockImplementation(() => now * 1000)
  try {
    const engine = createSfx({ context, storage: null })
    engine.unlock()
    ctx.state = 'suspended'
    now = 10
    engine.pop(60)
    expect(made.sources).toBe(0)
    engine.unlock()
    expect(made.resumes).toBe(2)
    engine.pop(60)
    expect(made.sources).toBeGreaterThan(0)
  } finally {
    spy.mockRestore()
  }
})

test('the first sounds on a new context wait for the compressor to settle', () => {
  const { context, made, ctx } = fakeContext()
  const engine = createSfx({ context, storage: null })
  engine.unlock()
  engine.pop(60)
  expect(made.starts.length).toBeGreaterThan(0)
  expect(Math.min(...made.starts)).toBeGreaterThanOrEqual(0.05)
  ctx.currentTime = 12
  made.starts.length = 0
  engine.buy()
  expect(Math.min(...made.starts)).toBe(12)
})

test('every sound is rate limited', () => {
  const { context, made } = fakeContext()
  let now = 5
  const engine = createSfx({ context, storage: null, time: () => now, random: () => 0.5 })
  engine.unlock()
  const fire: Array<[string, () => void]> = [
    ['click', () => engine.click()],
    ['miss', () => engine.miss()],
    ['wrap', () => engine.wrap(0.4)],
    ['stage', () => engine.stage(2)],
    ['crit', () => engine.crit()],
    ['pop', () => engine.pop(80)],
    ['energy', () => engine.energy()],
    ['cane', () => engine.cane()],
    ['exhausted', () => engine.exhausted()],
    ['buy', () => engine.buy()],
    ['win', () => engine.win()],
  ]
  for (const [name, play] of fire) {
    now += 10
    const before = made.sources
    play()
    const once = made.sources - before
    expect(once, name).toBeGreaterThan(0)
    for (let i = 0; i < 20; i += 1) play()
    expect(made.sources - before, name).toBe(once)
    now += 10
    play()
    expect(made.sources - before, name).toBe(once * 2)
  }
})

test('dense pops fall back to a lean voice', () => {
  const { context, made } = fakeContext()
  let now = 0
  const engine = createSfx({ context, storage: null, time: () => now, random: () => 0.5 })
  engine.unlock()
  const costs: number[] = []
  for (let i = 0; i < 30; i += 1) {
    now = 1 + i * 0.06
    const before = made.sources
    engine.pop(100)
    costs.push(made.sources - before)
  }
  expect(costs[0]).toBe(5)
  expect(costs).toContain(2)
  expect(costs.every((cost) => cost === 2 || cost === 5)).toBe(true)
})

test('the voice cap drops quiet sounds first and never drops the important ones', () => {
  const { context, made } = fakeContext()
  let now = 1
  const engine = createSfx({ context, storage: null, time: () => now, random: () => 0.5 })
  engine.unlock()
  const count = (play: () => void) => {
    const before = made.sources
    play()
    return made.sources - before
  }
  engine.win()
  engine.buy()
  engine.exhausted()
  expect(made.sources).toBe(26)
  expect(count(() => engine.wrap(0.5))).toBe(0)
  expect(count(() => engine.miss())).toBe(0)
  expect(count(() => engine.pop(100))).toBe(2)
  now = 1.08
  expect(count(() => engine.buy())).toBe(6)
  now = 1.16
  expect(count(() => engine.buy())).toBe(6)
  expect(count(() => engine.pop(100))).toBe(0)
  expect(count(() => engine.cane())).toBe(0)
  now = 1.24
  expect(count(() => engine.buy())).toBe(6)
  now = 4
  expect(count(() => engine.wrap(0.5))).toBe(3)
})

test('mute is read lazily once, remembered, and stops new sounds', () => {
  const { context, made } = fakeContext()
  const store = fakeStorage({ [MUTE_KEY]: '1' })
  const engine = createSfx({ context, storage: store.storage, time: () => 1 })
  expect(store.reads()).toBe(0)
  expect(engine.isMuted()).toBe(true)
  expect(engine.isMuted()).toBe(true)
  expect(store.reads()).toBe(1)
  engine.unlock()
  expect((engine.output() as GainNode).gain.value).toBe(0)
  fireAll(engine)
  expect(made.sources).toBe(0)
  engine.setMuted(false)
  expect(store.data.get(MUTE_KEY)).toBe('0')
  expect(engine.isMuted()).toBe(false)
  expect((engine.output() as GainNode).gain.value).toBe(1)
  fireAll(engine)
  expect(made.sources).toBeGreaterThan(0)
  engine.setMuted(true)
  expect(store.data.get(MUTE_KEY)).toBe('1')
  expect((engine.output() as GainNode).gain.value).toBe(0)
  expect(createSfx({ storage: store.storage }).isMuted()).toBe(true)
})

test('sound defaults to on, and broken storage is tolerated', () => {
  expect(createSfx({ storage: fakeStorage().storage }).isMuted()).toBe(false)
  expect(createSfx({ storage: null }).isMuted()).toBe(false)
  const broken: MuteStorage = {
    getItem() {
      throw new Error('denied')
    },
    setItem() {
      throw new Error('denied')
    },
  }
  const engine = createSfx({ storage: broken })
  expect(engine.isMuted()).toBe(false)
  expect(() => engine.setMuted(true)).not.toThrow()
  expect(engine.isMuted()).toBe(true)
})
