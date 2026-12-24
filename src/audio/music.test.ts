import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { VOICES, createMusic } from './music'
import { SONGS, parseSong } from './songs'

const STEP = 0.12

function fakeSource() {
  const made = { oscillators: 0, fades: 0, disconnects: 0 }
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {
      made.fades += 1
    },
  })
  const node = () => ({
    type: '',
    gain: param(),
    frequency: param(),
    connect() {},
    disconnect() {
      made.disconnects += 1
    },
    start() {},
    stop() {},
  })
  const ctx = {
    state: 'running',
    currentTime: 0,
    createGain: node,
    createOscillator: () => {
      made.oscillators += 1
      return node()
    },
  }
  const out = node()
  const source = {
    context: () => ctx as unknown as BaseAudioContext,
    output: () => out as unknown as AudioNode,
  }
  const run = (seconds: number) => {
    for (let elapsed = 0; elapsed < seconds; elapsed += STEP) {
      ctx.currentTime += STEP
      vi.advanceTimersByTime(STEP * 1000)
    }
  }
  return { source, made, ctx, run }
}

function seconds(index: number): number {
  const song = SONGS[index]
  return (parseSong(song).reduce((total, note) => total + note.beats, 0) * 60) / song.bpm
}

function seeded() {
  let seed = 11
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

test('the voice list has three distinct voices', () => {
  expect(new Set(VOICES).size).toBe(3)
})

test('play starts the chosen song in the chosen voice', () => {
  const { source, made, run } = fakeSource()
  const music = createMusic(source)
  const heard: (string | null)[] = []
  music.subscribe((name) => heard.push(name))
  expect(heard).toEqual([])
  expect(music.playing()).toBeNull()

  music.play(4, 'flute')
  expect(music.nowPlaying()).toBe(SONGS[4].name)
  expect(music.playing()).toEqual({ index: 4, name: SONGS[4].name, voice: 'flute' })
  expect(heard).toEqual([SONGS[4].name])

  run(2)
  expect(made.oscillators).toBeGreaterThan(0)
})

test('play replaces whatever was playing and fades it out', () => {
  const { source, made, run } = fakeSource()
  const music = createMusic(source)
  const heard: (string | null)[] = []
  music.subscribe((name) => heard.push(name))

  music.play(0, 'bells')
  run(1)
  music.play(1, 'chip')
  expect(made.fades).toBe(1)
  expect(music.playing()).toEqual({ index: 1, name: SONGS[1].name, voice: 'chip' })
  music.play(1, 'flute')
  expect(made.fades).toBe(2)
  expect(music.playing()).toEqual({ index: 1, name: SONGS[1].name, voice: 'flute' })
  expect(heard).toEqual([SONGS[0].name, SONGS[1].name, SONGS[1].name])

  run(1)
  expect(made.disconnects).toBe(2)
})

test('a played song stops at its end and nothing follows it', () => {
  const { source, made, run } = fakeSource()
  const music = createMusic(source)
  const heard: (string | null)[] = []
  music.subscribe((name) => heard.push(name))

  music.play(3, 'bells')
  run(seconds(3) - 1)
  expect(music.nowPlaying()).toBe(SONGS[3].name)
  expect(heard).toEqual([SONGS[3].name])

  run(2)
  expect(music.nowPlaying()).toBeNull()
  expect(music.playing()).toBeNull()
  expect(heard).toEqual([SONGS[3].name, null])

  const after = made.oscillators
  run(30)
  expect(made.oscillators).toBe(after)
  expect(heard).toEqual([SONGS[3].name, null])
  expect(vi.getTimerCount()).toBe(0)
})

test('stop silences the song and reports nothing playing', () => {
  const { source, made, run } = fakeSource()
  const music = createMusic(source)
  const heard: (string | null)[] = []
  music.subscribe((name) => heard.push(name))

  music.stop()
  expect(heard).toEqual([])

  music.play(2, 'chip')
  run(1)
  music.stop()
  expect(made.fades).toBe(1)
  expect(music.nowPlaying()).toBeNull()
  expect(heard).toEqual([SONGS[2].name, null])

  const after = made.oscillators
  run(5)
  expect(made.oscillators).toBe(after)
  expect(made.disconnects).toBe(1)

  music.stop()
  expect(heard).toEqual([SONGS[2].name, null])

  music.play(2, 'bells')
  run(1)
  expect(made.oscillators).toBeGreaterThan(after)
  expect(heard).toEqual([SONGS[2].name, null, SONGS[2].name])
})

test('play ignores songs and voices that do not exist', () => {
  const { source } = fakeSource()
  const music = createMusic(source)
  music.play(SONGS.length, 'bells')
  music.play(-1, 'bells')
  music.play(0.5, 'bells')
  music.play(0, 'organ' as never)
  expect(music.playing()).toBeNull()
  expect(vi.getTimerCount()).toBe(0)
})

test('play does nothing before audio is unlocked', () => {
  const music = createMusic({ context: () => null, output: () => null })
  music.play(0, 'bells')
  expect(music.playing()).toBeNull()
  expect(vi.getTimerCount()).toBe(0)
})

test('the rotation still moves on to another song by itself', () => {
  const { source, run } = fakeSource()
  const music = createMusic(source, seeded())
  const heard: (string | null)[] = []
  music.subscribe((name) => heard.push(name))

  music.start()
  const first = music.playing()!
  expect(heard).toEqual([first.name])
  music.start()
  expect(heard).toEqual([first.name])

  run(seconds(first.index) + 3)
  const second = music.playing()!
  expect(second.index).not.toBe(first.index)
  expect(heard).toEqual([first.name, second.name])
})

test('the rotation plays every song once before repeating and never reports silence', () => {
  const { source, run } = fakeSource()
  const music = createMusic(source, seeded())
  const heard: (string | null)[] = []
  music.subscribe((name) => heard.push(name))

  music.start()
  for (let i = 1; i < SONGS.length; i++) run(seconds(music.playing()!.index) + 3)
  expect(heard).toHaveLength(SONGS.length)
  expect(new Set(heard).size).toBe(SONGS.length)
  expect(heard).not.toContain(null)
})

test('next skips to a different song and keeps the rotation going', () => {
  const { source, made, run } = fakeSource()
  const music = createMusic(source, seeded())
  const heard: (string | null)[] = []

  music.next()
  expect(music.nowPlaying()).toBeNull()

  music.start()
  music.subscribe((name) => heard.push(name))
  const first = music.playing()!
  run(1)
  music.next()
  const second = music.playing()!
  expect(made.fades).toBe(1)
  expect(second.index).not.toBe(first.index)

  run(seconds(second.index) + 3)
  const third = music.playing()!
  expect(third.index).not.toBe(second.index)
  expect(heard).toEqual([first.name, second.name, third.name])
})

test('a new subscriber is told the current song and can unsubscribe', () => {
  const { source } = fakeSource()
  const music = createMusic(source)
  music.play(5, 'bells')
  const heard: (string | null)[] = []
  const off = music.subscribe((name) => heard.push(name))
  expect(heard).toEqual([SONGS[5].name])
  off()
  music.stop()
  expect(heard).toEqual([SONGS[5].name])
})
