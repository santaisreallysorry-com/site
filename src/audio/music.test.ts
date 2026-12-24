import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { VOICES, createMusic, type Playing } from './music'
import { SONGS, parseSong, type Song } from './songs'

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

function extras(): Song[] {
  return [3, 6].map((from, index) => ({
    name: `Dropped in ${index + 1}`,
    bpm: 200,
    beatsPerBar: 4,
    score: '',
    notes: parseSong(SONGS[from]).slice(0, 8),
    startBeat: index,
  }))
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

test('added songs can be played by their new index', () => {
  const { source, made, run } = fakeSource()
  const music = createMusic(source)
  const [first, second] = extras()
  music.play(SONGS.length, 'bells')
  expect(music.playing()).toBeNull()

  expect(music.addSongs([first])).toEqual([SONGS.length])
  expect(music.addSongs([])).toEqual([])
  expect(music.addSongs([second])).toEqual([SONGS.length + 1])

  music.play(SONGS.length + 1, 'chip')
  expect(music.playing()).toEqual({ index: SONGS.length + 1, name: second.name, voice: 'chip' })
  run(1)
  expect(made.oscillators).toBeGreaterThan(0)
  const length = (second.notes!.reduce((total, note) => total + note.beats, 0) * 60) / second.bpm
  run(length + 1)
  expect(music.playing()).toBeNull()

  music.play(0, 'flute')
  expect(music.playing()).toEqual({ index: 0, name: SONGS[0].name, voice: 'flute' })
  music.play(SONGS.length + 2, 'flute')
  expect(music.playing()).toEqual({ index: 0, name: SONGS[0].name, voice: 'flute' })
})

test('added songs join the rotation at the next reshuffle without disturbing the current one', () => {
  const round = (withExtras: boolean) => {
    const { source, run } = fakeSource()
    const music = createMusic(source, seeded())
    const heard: Playing[] = []
    music.start()
    heard.push(music.playing()!)
    run(1)
    if (withExtras) music.addSongs(extras())
    for (let i = 1; i < SONGS.length * 3 + 2; i++) {
      music.next()
      heard.push(music.playing()!)
    }
    return heard
  }
  const plain = round(false)
  const grown = round(true)
  const count = SONGS.length

  expect(grown.slice(0, count)).toEqual(plain.slice(0, count))
  expect(new Set(grown.slice(0, count).map((song) => song.index)).size).toBe(count)
  expect(Math.max(...plain.map((song) => song.index))).toBe(count - 1)

  const second = grown.slice(count, count * 2 + 2)
  expect(second.map((song) => song.index).sort((a, b) => a - b)).toEqual(Array.from({ length: count + 2 }, (_, i) => i))
  expect(second.filter((song) => song.index >= count).map((song) => song.name).sort()).toEqual([
    'Dropped in 1',
    'Dropped in 2',
  ])
  grown.forEach((song, i) => {
    if (i > 0) expect(song.index).not.toBe(grown[i - 1].index)
  })
})

test('the rotation plays an added song through and moves on by itself', () => {
  const { source, run } = fakeSource()
  const music = createMusic(source, seeded())
  music.addSongs(extras())
  music.start()
  const heard: (string | null)[] = []
  music.subscribe((name) => heard.push(name))
  while (music.playing()!.index < SONGS.length) music.next()
  const added = music.playing()!
  run(10)
  expect(music.playing()!.index).not.toBe(added.index)
  expect(heard).not.toContain(null)
})
