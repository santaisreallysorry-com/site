import { expect, test } from 'vitest'
import { SONGS, midiToHz, nextSongIndex, parseBars, parseNote, parseSong } from './songs'

const sum = (beats: number[]) => beats.reduce((a, b) => a + b, 0)

test('notes parse to midi numbers and beats', () => {
  expect(parseNote('C4:1')).toEqual({ midi: 60, beats: 1 })
  expect(parseNote('A4:.5')).toEqual({ midi: 69, beats: 0.5 })
  expect(parseNote('F#4:1.5')).toEqual({ midi: 66, beats: 1.5 })
  expect(parseNote('Bb4:2')).toEqual({ midi: 70, beats: 2 })
  expect(parseNote('R:3')).toEqual({ midi: null, beats: 3 })
  expect(() => parseNote('H4:1')).toThrow()
  expect(midiToHz(69)).toBeCloseTo(440)
  expect(midiToHz(60)).toBeCloseTo(261.63, 1)
})

test.each(SONGS)('$name has whole bars and a singable range', (song) => {
  const bars = parseBars(song.score)
  const lengths = bars.map((bar) => sum(bar.map((note) => note.beats)))
  expect(sum(lengths) % song.beatsPerBar).toBeCloseTo(0)

  let carried = 0
  for (const length of lengths) {
    if (Math.abs(length - song.beatsPerBar) < 1e-9) continue
    carried += length
    expect(carried).toBeLessThanOrEqual(song.beatsPerBar + 1e-9)
    if (Math.abs(carried - song.beatsPerBar) < 1e-9) carried = 0
  }
  expect(carried).toBeCloseTo(0)

  const notes = parseSong(song)
  expect(notes.length).toBeGreaterThan(20)
  for (const note of notes) {
    expect(note.beats).toBeGreaterThan(0)
    if (note.midi !== null) {
      expect(note.midi).toBeGreaterThanOrEqual(55)
      expect(note.midi).toBeLessThanOrEqual(81)
    }
  }
  expect(song.bpm).toBeGreaterThan(60)
})

test('the rotation plays every song before repeating and never plays one twice in a row', () => {
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const queue: number[] = []
  let last = -1
  for (let round = 0; round < 20; round++) {
    const played = new Set<number>()
    for (let i = 0; i < SONGS.length; i++) {
      const next = nextSongIndex(SONGS.length, queue, last, random)
      expect(next).not.toBe(last)
      played.add(next)
      last = next
    }
    expect(played.size).toBe(SONGS.length)
  }
})

test('a song with ready-made notes skips the text score', () => {
  const notes = parseSong(SONGS[2]).slice(0, 6)
  expect(parseSong({ name: 'Imported', bpm: 120, beatsPerBar: 4, score: '', notes })).toBe(notes)
  expect(parseSong({ name: 'Imported', bpm: 120, beatsPerBar: 4, score: 'not a score', notes })).toBe(notes)
  expect(parseSong({ name: 'Written', bpm: 120, beatsPerBar: 4, score: 'C4:1 R:1 | G4:2' })).toEqual([
    { midi: 60, beats: 1 },
    { midi: null, beats: 1 },
    { midi: 67, beats: 2 },
  ])
})
