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
  type Gate,
  type Priority,
} from './sfxLogic'

export interface Sfx {
  unlock(): void
  setMuted(muted: boolean): void
  isMuted(): boolean
  click(): void
  miss(): void
  wrap(progress: number): void
  stage(stage: number): void
  crit(): void
  pop(size: number): void
  energy(): void
  cane(): void
  exhausted(): void
  buy(): void
  win(): void
}

export interface MuteStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface SfxOptions {
  context?: () => BaseAudioContext | null
  time?: () => number
  random?: () => number
  storage?: MuteStorage | null
}

export interface SfxEngine extends Sfx {
  context(): BaseAudioContext | null
  output(): AudioNode | null
  fault(): unknown
}

export const MUTE_KEY = 'wrapping-rush-muted'

const MASTER_GAIN = 0.85
const SHIMMER = 2.76
const WARM_UP = 0.05

interface Rig {
  ctx: BaseAudioContext
  bus: GainNode
  out: GainNode
  noise: AudioBuffer
}

interface Shape {
  at: number
  dur: number
  gain: number
  attack?: number
  hold?: number
}

interface Tone extends Shape {
  hz: number
  to?: number
  glide?: number
  type?: OscillatorType
}

interface Hiss extends Shape {
  kind: BiquadFilterType
  hz: number
  q: number
  offset: number
}

function browserContext(): BaseAudioContext | null {
  const scope = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  const Ctor = scope.AudioContext ?? scope.webkitAudioContext
  return Ctor ? new Ctor({ latencyHint: 'interactive' }) : null
}

function browserStorage(): MuteStorage | null {
  try {
    return (globalThis as { localStorage?: MuteStorage }).localStorage ?? null
  } catch {
    return null
  }
}

function loadMuted(storage: MuteStorage | null): boolean {
  try {
    return storage?.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

function saveMuted(storage: MuteStorage | null, muted: boolean): void {
  try {
    storage?.setItem(MUTE_KEY, muted ? '1' : '0')
  } catch {
    return
  }
}

function buildRig(ctx: BaseAudioContext, random: () => number, muted: boolean): Rig {
  const bus = ctx.createGain()
  bus.gain.value = MASTER_GAIN
  const squash = ctx.createDynamicsCompressor()
  squash.threshold.value = -20
  squash.knee.value = 14
  squash.ratio.value = 10
  squash.attack.value = 0.002
  squash.release.value = 0.12
  const out = ctx.createGain()
  out.gain.value = muted ? 0 : 1
  bus.connect(squash)
  squash.connect(out)
  out.connect(ctx.destination)
  const noise = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate)), ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i += 1) samples[i] = random() * 2 - 1
  return { ctx, bus, out, noise }
}

function shape(param: AudioParam, v: Shape): void {
  const attack = v.attack ?? 0.002
  param.setValueAtTime(0, v.at)
  param.linearRampToValueAtTime(v.gain, v.at + attack)
  if (v.hold) param.setValueAtTime(v.gain, v.at + attack + v.hold)
  param.exponentialRampToValueAtTime(0.0001, v.at + v.dur)
}

function tone(rig: Rig, v: Tone): void {
  const osc = rig.ctx.createOscillator()
  const amp = rig.ctx.createGain()
  osc.type = v.type ?? 'sine'
  osc.frequency.setValueAtTime(v.hz, v.at)
  if (v.to) osc.frequency.exponentialRampToValueAtTime(v.to, v.at + (v.glide ?? v.dur))
  shape(amp.gain, v)
  osc.connect(amp)
  amp.connect(rig.bus)
  osc.start(v.at)
  osc.stop(v.at + v.dur + 0.02)
}

function hiss(rig: Rig, v: Hiss): void {
  const src = rig.ctx.createBufferSource()
  const filter = rig.ctx.createBiquadFilter()
  const amp = rig.ctx.createGain()
  src.buffer = rig.noise
  src.loop = true
  filter.type = v.kind
  filter.frequency.value = v.hz
  filter.Q.value = v.q
  shape(amp.gain, v)
  src.connect(filter)
  filter.connect(amp)
  amp.connect(rig.bus)
  src.start(v.at, clamp01(v.offset) * 0.9)
  src.stop(v.at + v.dur + 0.02)
}

export function createSfx(options: SfxOptions = {}): SfxEngine {
  const random = options.random ?? Math.random
  const live = !options.time
  const clock = options.time ?? (() => performance.now() / 1000)
  const makeContext = options.context ?? browserContext
  const pool = createVoicePool()
  const gates = {
    click: createGate(0.04),
    miss: createGate(0.08),
    wrap: createGate(0.04),
    stage: createGate(0.045),
    crit: createGate(0.07),
    pop: createGate(0.05),
    energy: createGate(0.09),
    cane: createGate(0.09),
    exhausted: createGate(0.5),
    buy: createGate(0.07),
    win: createGate(1.5),
  }

  let rig: Rig | null = null
  let failed = false
  let muted: boolean | null = null
  let storage: MuteStorage | null | undefined = options.storage
  let resumedAt = -Infinity
  let fault: unknown = null

  const store = (): MuteStorage | null => {
    if (storage === undefined) storage = browserStorage()
    return storage
  }

  const isMuted = (): boolean => {
    if (muted === null) muted = loadMuted(store())
    return muted
  }

  const play = (
    gate: Gate,
    cost: number,
    priority: Priority,
    length: number,
    build: (rig: Rig, at: number, skipped: number) => void,
  ): void => {
    if (!rig || isMuted()) return
    const now = clock()
    if (live && !contextReady(rig.ctx.state, now - resumedAt)) return
    if (pool.active(now) + cost > voiceBudget(priority, MAX_VOICES)) return
    const skipped = gate(now)
    if (skipped === null) return
    pool.add(now + length, cost)
    try {
      build(rig, live ? Math.max(rig.ctx.currentTime, WARM_UP) : now, skipped)
    } catch (error) {
      fault = error
    }
  }

  return {
    unlock() {
      if (failed) return
      if (!rig) {
        try {
          const ctx = makeContext()
          if (!ctx) {
            failed = true
            return
          }
          rig = buildRig(ctx, random, isMuted())
        } catch (error) {
          fault = error
          failed = true
          rig = null
          return
        }
      }
      const ctx = rig.ctx
      if (!live || ctx.state === 'running' || ctx.state === 'closed') return
      resumedAt = clock()
      try {
        void (ctx as AudioContext).resume().catch(() => {})
      } catch (error) {
        fault = error
      }
    },

    setMuted(next) {
      muted = next
      saveMuted(store(), next)
      if (!rig) return
      try {
        const gain = rig.out.gain
        gain.cancelScheduledValues(0)
        gain.value = next ? 0 : 1
      } catch (error) {
        fault = error
      }
    },

    isMuted,

    click() {
      play(gates.click, 2, 0, 0.06, (r, at) => {
        const hz = jitter(1320, 40, random())
        tone(r, { at, hz, to: hz * 0.75, dur: 0.045, gain: 0.07 })
        hiss(r, { at, kind: 'highpass', hz: 5000, q: 0.7, dur: 0.012, gain: 0.03, offset: random() })
      })
    },

    miss() {
      play(gates.miss, 1, 0, 0.12, (r, at) => {
        const hz = jitter(210, 60, random())
        tone(r, { at, type: 'triangle', hz, to: hz * 0.52, dur: 0.1, gain: 0.05, attack: 0.004 })
      })
    },

    wrap(progress) {
      play(gates.wrap, 3, 0, 0.09, (r, at) => {
        const p = clamp01(progress)
        hiss(r, {
          at,
          kind: 'bandpass',
          hz: 2600 + 2600 * random(),
          q: 0.8,
          dur: 0.055,
          gain: 0.1,
          attack: 0.003,
          offset: random(),
        })
        hiss(r, {
          at: at + 0.018 + 0.012 * random(),
          kind: 'bandpass',
          hz: 4200 + 3000 * random(),
          q: 1.4,
          dur: 0.03,
          gain: 0.06,
          offset: random(),
        })
        tone(r, { at, hz: jitter(wrapTickHz(p), 30, random()), dur: 0.035, gain: 0.03 + 0.015 * p })
      })
    },

    stage(stage) {
      play(gates.stage, 2, 0, 0.14, (r, at) => {
        const hz = jitter(stageHz(stage), 12, random())
        tone(r, { at, type: 'triangle', hz, dur: 0.12, gain: 0.08, attack: 0.003 })
        tone(r, { at, hz: hz * 2, dur: 0.07, gain: 0.03 })
      })
    },

    crit() {
      play(gates.crit, 4, 1, 0.22, (r, at) => {
        critSteps(random()).forEach((step, i) => {
          tone(r, { at: at + i * 0.03, hz: jitter(ladderHz(step), 15, random()), dur: 0.1, gain: 0.05 })
        })
      })
    },

    pop(size) {
      const weight = popWeight(size)
      const ring = 0.22 + 0.24 * weight
      const lean = pool.active(clock()) >= MAX_VOICES / 2
      play(gates.pop, lean ? 2 : 5, 1, ring, (r, at, skipped) => {
        const boost = popBoost(skipped)
        const hz = jitter(popHz(size), 18, random())
        tone(r, { at, hz, dur: ring, gain: 0.07 * boost })
        tone(r, {
          at,
          hz: 560 - 260 * weight,
          to: 190 - 80 * weight,
          dur: 0.055 + 0.025 * weight,
          gain: (0.07 + 0.05 * weight) * boost,
        })
        if (lean) return
        tone(r, { at, hz: hz * SHIMMER, dur: ring * 0.6, gain: 0.02 * boost })
        tone(r, { at, hz: hz * SHIMMER * 1.013, dur: ring * 0.6, gain: 0.02 * boost })
        tone(r, { at, hz: hz / 2, dur: ring, gain: (0.01 + 0.05 * weight) * boost, attack: 0.004 })
      })
    },

    energy() {
      play(gates.energy, 2, 1, 0.22, (r, at) => {
        const hz = jitter(330, 50, random())
        tone(r, { at, hz, to: hz * 2, dur: 0.11, gain: 0.11, attack: 0.008 })
        tone(r, { at: at + 0.085, hz: hz * 1.335, to: hz * 2.67, dur: 0.12, gain: 0.09, attack: 0.008 })
      })
    },

    cane() {
      play(gates.cane, 4, 1, 0.36, (r, at) => {
        CANE_STEPS.forEach((step, i) => {
          const hz = jitter(ladderHz(step), 10, random())
          tone(r, { at: at + i * 0.09, hz, dur: 0.24, gain: 0.08 })
          tone(r, { at: at + i * 0.09, hz: hz * SHIMMER, dur: 0.1, gain: 0.018 })
        })
      })
    },

    exhausted() {
      play(gates.exhausted, 2, 2, 0.75, (r, at) => {
        tone(r, { at, type: 'triangle', hz: 392, to: 147, glide: 0.6, dur: 0.72, gain: 0.12, attack: 0.02, hold: 0.3 })
        tone(r, { at, type: 'triangle', hz: 395, to: 145.5, glide: 0.6, dur: 0.72, gain: 0.05, attack: 0.02, hold: 0.3 })
      })
    },

    buy() {
      play(gates.buy, 6, 2, 0.6, (r, at) => {
        const [first, second] = BUY_STEPS.map((step) => jitter(ladderHz(step), 8, random()))
        hiss(r, { at, kind: 'highpass', hz: 6000, q: 0.7, dur: 0.02, gain: 0.04, offset: random() })
        tone(r, { at, hz: first, dur: 0.16, gain: 0.09 })
        tone(r, { at, hz: first * SHIMMER, dur: 0.07, gain: 0.02 })
        tone(r, { at: at + 0.075, hz: second, dur: 0.5, gain: 0.1 })
        tone(r, { at: at + 0.075, hz: second * SHIMMER, dur: 0.25, gain: 0.018 })
        tone(r, { at: at + 0.075, hz: second * SHIMMER * 1.01, dur: 0.25, gain: 0.018 })
      })
    },

    win() {
      play(gates.win, WIN_FIGURE.length * 2 + WIN_SPARKLE.length, 2, 1.5, (r, at) => {
        for (const note of WIN_FIGURE) {
          const hz = ladderHz(note.step)
          const base = { at: at + note.at, dur: note.dur + 0.12, attack: 0.006, hold: note.dur * 0.5 }
          tone(r, { ...base, type: 'triangle', hz, gain: 0.1 })
          tone(r, { ...base, hz: hz * 2, gain: 0.035 })
        }
        for (const note of WIN_SPARKLE) {
          tone(r, { at: at + note.at, hz: ladderHz(note.step), dur: note.dur, gain: 0.04 })
        }
      })
    },

    context: () => rig?.ctx ?? null,
    output: () => rig?.out ?? null,
    fault: () => fault,
  }
}

export const sfx: Sfx = createSfx()
