import { sfx, type SfxEngine } from './sfx'
import { SONGS, midiToHz, nextSongIndex, parseSong, type Note } from './songs'

const LOOKAHEAD = 0.45
const TICK_MS = 120
const GAP_SECONDS = 1.6
const FIRST_DELAY = 0.6
const MUSIC_GAIN = 0.55
const BEHIND_LIMIT = 0.25
const SKIP_DELAY = 0.2
const FADE_SECONDS = 0.03

type Voice = 'bells' | 'chip' | 'flute'
const VOICES: Voice[] = ['bells', 'chip', 'flute']

export interface Music {
  start(): void
  next(): void
  nowPlaying(): string | null
  subscribe(listener: (name: string) => void): () => void
}

type Source = Pick<SfxEngine, 'context' | 'output'>

function envelope(param: AudioParam, at: number, peak: number, attack: number, hold: number, release: number): void {
  param.setValueAtTime(0, at)
  param.linearRampToValueAtTime(peak, at + attack)
  param.setValueAtTime(peak, at + attack + hold)
  param.exponentialRampToValueAtTime(0.0001, at + attack + hold + release)
}

function partial(
  ctx: BaseAudioContext,
  out: AudioNode,
  type: OscillatorType,
  hz: number,
  at: number,
  peak: number,
  attack: number,
  hold: number,
  release: number,
): void {
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(hz, at)
  envelope(amp.gain, at, peak, attack, hold, release)
  osc.connect(amp)
  amp.connect(out)
  osc.start(at)
  osc.stop(at + attack + hold + release + 0.03)
}

function playNote(ctx: BaseAudioContext, out: AudioNode, voice: Voice, midi: number, at: number, dur: number): void {
  const hz = midiToHz(midi)
  if (voice === 'bells') {
    const ring = Math.min(1.6, Math.max(0.5, dur * 1.4))
    partial(ctx, out, 'sine', hz, at, 0.11, 0.004, 0, ring)
    partial(ctx, out, 'sine', hz * 2, at, 0.03, 0.004, 0, ring * 0.5)
    partial(ctx, out, 'sine', hz * 4, at, 0.012, 0.003, 0, 0.12)
    return
  }
  if (voice === 'chip') {
    const hold = Math.max(0.03, dur * 0.8 - 0.03)
    partial(ctx, out, 'square', hz, at, 0.032, 0.005, hold, 0.05)
    partial(ctx, out, 'triangle', hz / 2, at, 0.05, 0.005, hold, 0.05)
    return
  }
  const hold = Math.max(0.03, dur * 0.86 - 0.06)
  partial(ctx, out, 'sine', hz, at, 0.1, 0.03, hold, 0.12)
  partial(ctx, out, 'triangle', hz, at, 0.03, 0.03, hold, 0.1)
  partial(ctx, out, 'sine', hz * 2, at, 0.012, 0.03, hold, 0.08)
}

function sleighBell(ctx: BaseAudioContext, out: AudioNode, at: number, accent: boolean): void {
  const peak = accent ? 0.014 : 0.008
  partial(ctx, out, 'sine', 5274, at, peak, 0.002, 0, 0.07)
  partial(ctx, out, 'sine', 6644, at, peak * 0.8, 0.002, 0, 0.05)
}

export function createMusic(source: Source, random: () => number = Math.random): Music {
  const queue: number[] = []
  const listeners = new Set<(name: string) => void>()
  let bus: GainNode | null = null
  let songBus: GainNode | null = null
  let timer: ReturnType<typeof setInterval> | null = null
  let notes: Note[] = []
  let index = 0
  let nextTime = 0
  let secondsPerBeat = 0.5
  let beatsPerBar = 4
  let beat = 0
  let voice: Voice = 'bells'
  let last = -1
  let name: string | null = null

  const loadNext = (at: number) => {
    const pick = nextSongIndex(SONGS.length, queue, last, random)
    const song = SONGS[pick]
    last = pick
    notes = parseSong(song)
    index = 0
    beat = 0
    secondsPerBeat = 60 / song.bpm
    beatsPerBar = song.beatsPerBar
    voice = VOICES[Math.floor(random() * VOICES.length)]
    nextTime = at
    name = song.name
    const ctx = source.context()
    if (ctx && bus) {
      songBus = ctx.createGain()
      songBus.connect(bus)
    }
    for (const listener of listeners) listener(song.name)
  }

  const tick = () => {
    const ctx = source.context()
    if (!ctx || !bus || !songBus || ctx.state !== 'running') return
    const now = ctx.currentTime
    if (nextTime < now - BEHIND_LIMIT) nextTime = now + 0.08
    while (nextTime < now + LOOKAHEAD) {
      if (index >= notes.length) {
        loadNext(nextTime + GAP_SECONDS)
        break
      }
      const note = notes[index]
      index += 1
      const dur = note.beats * secondsPerBeat
      if (note.midi !== null) playNote(ctx, songBus, voice, note.midi, nextTime, dur)
      if (Math.abs(beat - Math.round(beat)) < 1e-6) {
        sleighBell(ctx, songBus, nextTime, Math.round(beat) % beatsPerBar === 0)
      }
      beat += note.beats
      nextTime += dur
    }
  }

  return {
    start() {
      if (timer) return
      const ctx = source.context()
      const out = source.output()
      if (!ctx || !out) return
      try {
        bus = ctx.createGain()
        bus.gain.value = MUSIC_GAIN
        bus.connect(out)
      } catch {
        bus = null
        return
      }
      loadNext(ctx.currentTime + FIRST_DELAY)
      timer = setInterval(tick, TICK_MS)
      if (typeof document === 'undefined') return
      document.addEventListener('visibilitychange', () => {
        const live = ctx as AudioContext
        if (document.hidden) void live.suspend?.().catch(() => {})
        else void live.resume?.().catch(() => {})
      })
    },
    next() {
      const ctx = source.context()
      if (!timer || !ctx || !bus) return
      const old = songBus
      if (old) {
        try {
          old.gain.setTargetAtTime(0, ctx.currentTime, FADE_SECONDS)
        } catch {
          old.gain.value = 0
        }
        setTimeout(() => old.disconnect(), 400)
      }
      loadNext(ctx.currentTime + SKIP_DELAY)
    },
    nowPlaying: () => name,
    subscribe(listener) {
      listeners.add(listener)
      if (name) listener(name)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export const music: Music = createMusic(sfx)
