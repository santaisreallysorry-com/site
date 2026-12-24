import { sfx, type SfxEngine } from './sfx'
import { SONGS, midiToHz, nextSongIndex, parseSong, type Note, type Song } from './songs'

const LOOKAHEAD = 0.45
const TICK_MS = 120
const GAP_SECONDS = 1.6
const FIRST_DELAY = 0.6
const MUSIC_GAIN = 0.55
const BEHIND_LIMIT = 0.25
const SKIP_DELAY = 0.2
const FADE_SECONDS = 0.03

export type Voice = 'bells' | 'chip' | 'flute'
export const VOICES: readonly Voice[] = ['bells', 'chip', 'flute']

export interface Playing {
  index: number
  name: string
  voice: Voice
}

export interface Music {
  start(): void
  next(): void
  play(songIndex: number, voice: Voice): void
  stop(): void
  addSongs(extra: Song[]): number[]
  nowPlaying(): string | null
  playing(): Playing | null
  subscribe(listener: (name: string | null) => void): () => void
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
    partial(ctx, out, 'sine', hz, at, 0.1, 0.003, 0, ring)
    partial(ctx, out, 'sine', hz * 2, at, 0.05, 0.003, 0, ring * 0.6)
    partial(ctx, out, 'sine', hz * 3, at, 0.028, 0.003, 0, ring * 0.4)
    partial(ctx, out, 'sine', hz * 4.2, at, 0.02, 0.002, 0, 0.22)
    partial(ctx, out, 'triangle', hz * 2, at, 0.014, 0.002, 0, 0.1)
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
  const songs: Song[] = [...SONGS]
  const queue: number[] = []
  const listeners = new Set<(name: string | null) => void>()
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
  let current: Playing | null = null
  let single = false

  const announce = () => {
    const name = current?.name ?? null
    for (const listener of listeners) listener(name)
  }

  const load = (pick: number, picked: Voice, at: number, once: boolean) => {
    const song = songs[pick]
    last = pick
    notes = parseSong(song)
    index = 0
    beat = song.startBeat ?? 0
    secondsPerBeat = 60 / song.bpm
    beatsPerBar = song.beatsPerBar
    voice = picked
    nextTime = at
    single = once
    current = { index: pick, name: song.name, voice: picked }
    const ctx = source.context()
    if (ctx && bus) {
      songBus = ctx.createGain()
      songBus.connect(bus)
    }
    announce()
  }

  const loadNext = (at: number) => {
    const pick = nextSongIndex(songs.length, queue, last, random)
    load(pick, VOICES[Math.floor(random() * VOICES.length)], at, false)
  }

  const halt = () => {
    if (timer) clearInterval(timer)
    timer = null
    notes = []
    index = 0
    single = false
    if (!current) return
    current = null
    announce()
  }

  const fade = (ctx: BaseAudioContext) => {
    const old = songBus
    if (!old) return
    songBus = null
    try {
      old.gain.setTargetAtTime(0, ctx.currentTime, FADE_SECONDS)
    } catch {
      old.gain.value = 0
    }
    setTimeout(() => old.disconnect(), 400)
  }

  const tick = () => {
    const ctx = source.context()
    if (!ctx || !bus || !songBus || ctx.state !== 'running') return
    const now = ctx.currentTime
    if (single && index >= notes.length) {
      if (now >= nextTime) halt()
      return
    }
    if (nextTime < now - BEHIND_LIMIT) nextTime = now + 0.08
    while (nextTime < now + LOOKAHEAD) {
      if (index >= notes.length) {
        if (!single) loadNext(nextTime + GAP_SECONDS)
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

  const ready = (): BaseAudioContext | null => {
    const ctx = source.context()
    const out = source.output()
    if (!ctx || !out) return null
    if (bus) return ctx
    try {
      bus = ctx.createGain()
      bus.gain.value = MUSIC_GAIN
      bus.connect(out)
    } catch {
      bus = null
      return null
    }
    if (typeof document === 'undefined') return ctx
    document.addEventListener('visibilitychange', () => {
      const live = ctx as AudioContext
      if (document.hidden) void live.suspend?.().catch(() => {})
      else void live.resume?.().catch(() => {})
    })
    return ctx
  }

  return {
    start() {
      if (timer) return
      const ctx = ready()
      if (!ctx) return
      loadNext(ctx.currentTime + FIRST_DELAY)
      timer = setInterval(tick, TICK_MS)
    },
    next() {
      const ctx = source.context()
      if (!timer || !ctx || !bus) return
      fade(ctx)
      loadNext(ctx.currentTime + SKIP_DELAY)
    },
    play(songIndex, picked) {
      if (!songs[songIndex] || !VOICES.includes(picked)) return
      const ctx = ready()
      if (!ctx) return
      fade(ctx)
      load(songIndex, picked, ctx.currentTime + SKIP_DELAY, true)
      if (!timer) timer = setInterval(tick, TICK_MS)
    },
    stop() {
      const ctx = source.context()
      if (ctx) fade(ctx)
      halt()
    },
    addSongs(extra) {
      const first = songs.length
      songs.push(...extra)
      return extra.map((_, offset) => first + offset)
    },
    nowPlaying: () => current?.name ?? null,
    playing: () => current,
    subscribe(listener) {
      listeners.add(listener)
      if (current) listener(current.name)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export const music: Music = createMusic(sfx)
