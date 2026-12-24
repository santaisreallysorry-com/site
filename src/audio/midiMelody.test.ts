import { expect, test } from 'vitest'
import { parseMidi } from './midi'
import {
  BASS_CHANNEL,
  BASS_TRACK,
  MELODY_CHANNEL,
  MELODY_TRACK,
  PART_NAMES,
  arrangeCarol,
  encodeMidi,
  noteEvents,
  tempo,
  timeSignature,
  trackName,
  tuneBeats,
  tuneOf,
  type FixtureEvent,
  type FixtureNote,
} from './midiFixtures'
import {
  MAX_SECONDS,
  MEDIAN_HIGH,
  MEDIAN_LOW,
  analyseMidi,
  convertParts,
  extractMelody,
  readFileName,
  selectPart,
} from './midiMelody'
import { SONGS, type Note } from './songs'

const JINGLE = SONGS[0]
const DECK = SONGS[1]
const DIVISION = 480

function expectTune(actual: Note[], expected: Note[]) {
  expect(actual.map((note) => note.midi)).toEqual(expected.map((note) => note.midi))
  actual.forEach((note, index) => expect(note.beats).toBeCloseTo(expected[index].beats, 9))
}

function median(notes: Note[]): number {
  const pitches = notes.flatMap((note) => (note.midi === null ? [] : [note.midi])).sort((a, b) => a - b)
  return pitches[Math.floor(pitches.length / 2)]
}

function single(notes: FixtureNote[], extra: FixtureEvent[] = [], channel = 0, division = DIVISION): Uint8Array {
  return encodeMidi({ format: 0, division, tracks: [{ events: [...extra, ...noteEvents(channel, notes)] }] })
}

function melodyOf(bytes: Uint8Array, file = 'Fixture.mid') {
  const melody = extractMelody(parseMidi(bytes), file)
  if (!melody) throw new Error('No melody found')
  return melody
}

function pitches(count: number): number[] {
  return tuneOf(DECK)
    .flatMap((note) => (note.midi === null ? [] : [note.midi]))
    .slice(0, count)
}

function line(beats: number[], pitchList = pitches(beats.length)): FixtureNote[] {
  let tick = 0
  return beats.map((length, index) => {
    const note = { tick, duration: Math.round(length * DIVISION) - 10, pitch: pitchList[index] }
    tick += Math.round(length * DIVISION)
    return note
  })
}

test.each(SONGS)('$name: the tune is picked from a multi-track file over bass, chords, pad and drums', (song) => {
  const { melody, parts } = analyseMidi(parseMidi(arrangeCarol({ song })), `${song.name}.mid`)
  expect(melody).not.toBeNull()
  expect(melody!.track).toBe(MELODY_TRACK)
  expect(melody!.channel).toBe(MELODY_CHANNEL)
  expect(melody!.name).toBe(song.name)
  expect(melody!.bpm).toBe(song.bpm)
  expect(melody!.beatsPerBar).toBe(song.beatsPerBar)
  expect(melody!.startBeat).toBe(0)
  expectTune(melody!.notes, tuneOf(song))

  expect(parts.map((part) => [part.track, part.channel])).toEqual([
    [2, 2],
    [3, 3],
    [4, 5],
    [5, 4],
  ])
  expect(parts.filter((part) => part.chosen).map((part) => part.track)).toEqual([MELODY_TRACK])
  const tune = parts[3]
  expect(tune.notes).toBe(tuneOf(song).filter((note) => note.midi !== null).length)
  expect(tune.low).toBe(Math.min(...tuneOf(song).flatMap((note) => note.midi ?? [])))
  expect(tune.high).toBe(Math.max(...tuneOf(song).flatMap((note) => note.midi ?? [])))
  for (const other of parts.slice(0, 3)) expect(other.score).toBeLessThan(tune.score - 10)
})

test.each(SONGS)('$name: the tune is picked from a single track holding every channel', (song) => {
  const bytes = arrangeCarol({ song, format: 0, runningStatus: true, zeroVelocityOff: true })
  const { melody, parts } = analyseMidi(parseMidi(bytes), `${song.name}.mid`)
  expect(melody!.track).toBe(0)
  expect(melody!.channel).toBe(MELODY_CHANNEL)
  expect(melody!.bpm).toBe(song.bpm)
  expectTune(melody!.notes, tuneOf(song))
  expect(parts.map((part) => [part.track, part.channel])).toEqual([
    [0, 2],
    [0, 3],
    [0, 4],
    [0, 5],
  ])
  expect(parts.filter((part) => part.chosen).map((part) => part.channel)).toEqual([MELODY_CHANNEL])
})

test('drums on channel 10 are never a candidate even though they look like a tune', () => {
  const midi = parseMidi(arrangeCarol({ song: DECK }))
  expect(midi.tracks[1].notes.length).toBeGreaterThan(100)
  const { parts } = analyseMidi(midi, 'Deck.mid')
  expect(parts.some((part) => part.channel === 10 || part.track === 1)).toBe(false)

  const moved = midi.tracks[1].notes.map((note) => ({ ...note, channel: 5 }))
  const pitched = { ...midi, tracks: midi.tracks.map((track, index) => (index === 1 ? { ...track, notes: moved } : track)) }
  expect(extractMelody(pitched, 'Deck.mid')!.track).toBe(1)
})

test('a part with only a handful of notes loses however well it sits', () => {
  const { parts, melody } = analyseMidi(parseMidi(arrangeCarol({ song: DECK })), 'Deck.mid')
  const pad = parts[2]
  expect(pad.notes).toBe(3)
  expect(pad.low).toBeGreaterThanOrEqual(55)
  expect(pad.chosen).toBe(false)
  expect(melody!.track).toBe(MELODY_TRACK)
})

test('a track named like a melody wins on its name', () => {
  const named = analyseMidi(parseMidi(arrangeCarol({ song: DECK, names: PART_NAMES })), 'Deck.mid')
  expect(named.parts.map((part) => part.name)).toEqual(['Bass', 'Chords', 'Pad', 'Melody'])
  expect(named.melody!.track).toBe(MELODY_TRACK)

  for (const label of ['Lead Vox', 'solo', 'Main VOICE', 'Vocals']) {
    const odd = analyseMidi(parseMidi(arrangeCarol({ song: DECK, names: { chords: label } })), 'Deck.mid')
    expect(odd.melody!.track).toBe(3)
    expect(odd.parts[1].chosen).toBe(true)
  }
})

test('a file name can force the track, or the track and channel', () => {
  const multi = parseMidi(arrangeCarol({ song: DECK }))
  const bass = analyseMidi(multi, `Deck the Halls.t${BASS_TRACK}.mid`)
  expect(bass.melody!.name).toBe('Deck the Halls')
  expect(bass.melody!.track).toBe(BASS_TRACK)
  expect(bass.melody!.channel).toBe(BASS_CHANNEL)
  expect(bass.melody!.notes).toHaveLength(multi.tracks[BASS_TRACK].notes.length)
  expect(bass.parts.filter((part) => part.chosen).map((part) => part.track)).toEqual([BASS_TRACK])

  expect(analyseMidi(multi, `Deck.t${BASS_TRACK}.mid`).source).toBe('file name')
  expect(extractMelody(multi, `Deck.t${MELODY_TRACK}c${MELODY_CHANNEL}.mid`)!.track).toBe(MELODY_TRACK)

  const one = parseMidi(arrangeCarol({ song: DECK, format: 0 }))
  expect(extractMelody(one, `Deck.t0c${BASS_CHANNEL}.mid`)!.channel).toBe(BASS_CHANNEL)
  expect(extractMelody(one, 'Deck.t0c3.midi')!.channel).toBe(3)
  expect(extractMelody(one, 'Deck.t0.mid')!.channel).toBe(MELODY_CHANNEL)
})

test('a forced part that does not exist falls back to the automatic choice', () => {
  const multi = parseMidi(arrangeCarol({ song: DECK }))
  for (const file of ['Deck.t9.mid', 'Deck.t5c7.mid', 'Deck.t1.mid', 'Deck.t1c10.mid', 'Deck.t4.mid', 'Deck.t4c5.mid']) {
    expect(analyseMidi(multi, file).source).toBe('automatic')
    const melody = extractMelody(multi, file)!
    expect(melody.track).toBe(MELODY_TRACK)
    expect(melody.name).toBe('Deck')
  }
})

test('file names become display names', () => {
  expect(readFileName('Jingle_Bells.mid')).toEqual({ name: 'Jingle Bells', track: null, channel: null })
  expect(readFileName('Silent-Night--final__mix.t5.MID')).toEqual({ name: 'Silent Night final mix', track: 5, channel: null })
  expect(readFileName('O  Holy_Night.t12c3.midi')).toEqual({ name: 'O Holy Night', track: 12, channel: 3 })
  expect(readFileName('Carol.T2C10.Mid')).toEqual({ name: 'Carol', track: 2, channel: 10 })
  expect(readFileName('  spaced - out  .mid').name).toBe('spaced out')
  expect(readFileName('_-_.mid').name).toBe('Untitled')
  expect(readFileName('.t3.mid')).toEqual({ name: 'Untitled', track: 3, channel: null })
  expect(readFileName('Song.t5.remix.mid')).toEqual({ name: 'Song.t5.remix', track: null, channel: null })
  expect(readFileName('Song.t5c.mid')).toEqual({ name: 'Song.t5c', track: null, channel: null })
  expect(readFileName('Song Name.t5c3.mid').name).toBe('Song Name')
})

test('triplets, sixteenths and swing all survive quantising, with loose timing', () => {
  const pattern = [1 / 3, 1 / 3, 1 / 3, 1 / 4, 1 / 4, 1 / 4, 1 / 4, 1 / 2, 1 / 2, 2 / 3, 1 / 3, 1]
  const beats = Array.from({ length: 36 }, (_, index) => pattern[index % pattern.length])
  const tune = pitches(beats.length)
  const expected = beats.map((length, index) => ({ midi: tune[index], beats: length }))
  const jitter = [3, -4, 0, 5, -2]

  for (const division of [480, 96, 120]) {
    let at = 0
    const notes = beats.map((length, index) => {
      const nudge = Math.round((jitter[index % jitter.length] * division) / 480)
      const note = { tick: Math.max(0, at + nudge), duration: Math.round(length * division) - 2 * Math.abs(nudge), pitch: tune[index] }
      at += Math.round(length * division)
      return note
    })
    const melody = melodyOf(single(notes, [], 0, division))
    expectTune(melody.notes, expected)
    for (const note of melody.notes) expect(note.beats * 12).toBeCloseTo(Math.round(note.beats * 12), 9)
  }
})

test('leading silence is dropped however long it is', () => {
  const melody = melodyOf(arrangeCarol({ song: DECK, leadBeats: 302 }))
  expect(melody.notes[0]).toEqual({ midi: 67, beats: 1.5 })
  expectTune(melody.notes, tuneOf(DECK))
  expect(melody.bpm).toBe(DECK.bpm)
  expect(melody.startBeat).toBe(2)

  const format0 = melodyOf(arrangeCarol({ song: DECK, format: 0, leadBeats: 1000, introBars: 0 }))
  expectTune(format0.notes, tuneOf(DECK))
  expect(format0.startBeat).toBe(0)
})

test('rests inside the tune are kept and a trailing rest is not', () => {
  const beats = [1, 0.5, 0.5, 1, 1, 1, 0.5, 0.5, 2]
  const notes = line(beats)
  notes[2].pitch = -1
  notes[4].pitch = -1
  const melody = melodyOf(single(notes.filter((note) => note.pitch >= 0).concat({ tick: 40 * DIVISION, duration: 240, pitch: 60 })))
  const tune = pitches(beats.length)
  expect(melody.notes.slice(0, 9)).toEqual([
    { midi: tune[0], beats: 1 },
    { midi: tune[1], beats: 0.5 },
    { midi: null, beats: 0.5 },
    { midi: tune[3], beats: 1 },
    { midi: null, beats: 1 },
    { midi: tune[5], beats: 1 },
    { midi: tune[6], beats: 0.5 },
    { midi: tune[7], beats: 0.5 },
    { midi: tune[8], beats: 2 },
  ])
  expect(melody.notes[9]).toEqual({ midi: null, beats: 32 })
  expect(melody.notes[melody.notes.length - 1].midi).not.toBeNull()
})

test('the tempo at the first melody note is used and later changes are ignored', () => {
  const melody = melodyOf(arrangeCarol({ song: DECK, laterTempo: true, leadBeats: 16 }))
  expect(melody.bpm).toBe(DECK.bpm)
  expectTune(melody.notes, tuneOf(DECK))
})

test('no tempo event means 120, and odd tempos are clamped', () => {
  const notes = line(Array.from({ length: 12 }, () => 1))
  expect(melodyOf(single(notes)).bpm).toBe(120)
  expect(melodyOf(single(notes, [tempo(DIVISION, 90)])).bpm).toBe(120)
  expect(melodyOf(single(notes, [tempo(0, 90)])).bpm).toBe(90)
  expect(melodyOf(single(notes, [tempo(0, 20)])).bpm).toBe(50)
  expect(melodyOf(single(notes, [tempo(0, 400)])).bpm).toBe(220)
  expect(melodyOf(single(notes, [tempo(0, 133.3)])).bpm).toBeCloseTo(133.3, 1)
})

test('the time signature sets the bar length', () => {
  const notes = line(Array.from({ length: 12 }, () => 1)).map((note) => ({ ...note, tick: note.tick + 7 * DIVISION }))
  expect(melodyOf(single(notes)).beatsPerBar).toBe(4)
  expect(melodyOf(single(notes)).startBeat).toBe(3)
  expect(melodyOf(single(notes, [timeSignature(0, 3, 4)])).beatsPerBar).toBe(3)
  expect(melodyOf(single(notes, [timeSignature(0, 3, 4)])).startBeat).toBe(1)
  expect(melodyOf(single(notes, [timeSignature(0, 6, 8)])).beatsPerBar).toBe(3)
  expect(melodyOf(single(notes, [timeSignature(0, 2, 2)])).beatsPerBar).toBe(4)
  expect(melodyOf(single(notes, [timeSignature(0, 3, 8)])).beatsPerBar).toBe(3)
  expect(melodyOf(single(notes, [timeSignature(0, 4, 4), timeSignature(6 * DIVISION, 3, 4)])).startBeat).toBe(1)
})

test('the tune is moved by whole octaves into a comfortable range', () => {
  const tune = tuneOf(DECK)
  for (const transpose of [-36, -24, -12, 0, 12, 24, 36]) {
    const melody = melodyOf(arrangeCarol({ song: DECK, melodyOnly: true, transpose }))
    expect(median(melody.notes)).toBeGreaterThanOrEqual(MEDIAN_LOW)
    expect(median(melody.notes)).toBeLessThanOrEqual(MEDIAN_HIGH)
    const moved = melody.notes.map((note, index) => note.midi! - tune[index].midi!)
    expect(new Set(moved).size).toBe(1)
    expect(Math.abs(moved[0]) % 12).toBe(0)
    if (transpose === 0) expect(moved[0]).toBe(0)
  }
  const bass = melodyOf(arrangeCarol({ song: DECK }), `Deck.t${BASS_TRACK}.mid`)
  expect(median(bass.notes)).toBeGreaterThanOrEqual(MEDIAN_LOW)
  expect(median(bass.notes)).toBeLessThanOrEqual(MEDIAN_HIGH)
})

test('a long file is cut at about four minutes', () => {
  const tune = tuneOf(JINGLE, 20)
  expect((tuneBeats(tune) * 60) / JINGLE.bpm).toBeGreaterThan(600)
  const melody = melodyOf(arrangeCarol({ song: JINGLE, melodyOnly: true, repeats: 20 }))
  const seconds = (tuneBeats(melody.notes) * 60) / melody.bpm
  expect(seconds).toBeLessThanOrEqual(MAX_SECONDS + 1e-6)
  expect(seconds).toBeGreaterThan(MAX_SECONDS - 5)
  expect(melody.notes.length).toBeLessThan(tune.length / 2)
  expect(melody.notes.map((note) => note.midi)).toEqual(tune.slice(0, melody.notes.length).map((note) => note.midi))
  expect(melody.notes[melody.notes.length - 1].midi).not.toBeNull()

  const short = melodyOf(arrangeCarol({ song: JINGLE, melodyOnly: true, repeats: 2 }))
  expectTune(short.notes, tuneOf(JINGLE, 2))
})

test('small gaps between notes are closed rather than turned into rests', () => {
  const tune = tuneOf(DECK)
  const melody = melodyOf(arrangeCarol({ song: DECK, gapTicks: 30 }))
  expect(melody.notes.map((note) => note.midi)).toEqual(tune.map((note) => note.midi))
  const last = melody.notes.length - 1
  expectTune(melody.notes.slice(0, last), tune.slice(0, last))
  expect(tune[last].beats - melody.notes[last].beats).toBeCloseTo(1 / 12, 9)
})

test('grace notes and rolled chords do not leave slivers', () => {
  const main = line([1, 1, 1, 1, 2, 1, 1, 2])
  const tune = pitches(8)
  const before = { tick: main[2].tick - 40, duration: 40, pitch: main[2].pitch - 2 }
  const above = { tick: main[5].tick - 20, duration: 30, pitch: main[5].pitch + 2 }
  const rollUp = [0, 40, 80].map((late, index) => ({ tick: 12 * DIVISION + late, duration: 2 * DIVISION - late - 10, pitch: 60 + index * 4 }))
  const rollDown = [0, 40, 80].map((late, index) => ({ tick: 14 * DIVISION + late, duration: 2 * DIVISION - late - 10, pitch: 72 - index * 4 }))
  const melody = melodyOf(single([...main, before, above, ...rollUp, ...rollDown]))
  expect(melody.notes).toEqual([
    { midi: tune[0], beats: 1 },
    { midi: tune[1], beats: 11 / 12 },
    { midi: tune[2], beats: 13 / 12 },
    { midi: tune[3], beats: 1 },
    { midi: tune[4], beats: 2 },
    { midi: tune[5], beats: 1 },
    { midi: tune[6], beats: 1 },
    { midi: tune[7], beats: 2 },
    { midi: null, beats: 2 },
    { midi: 68, beats: 2 },
    { midi: 72, beats: 2 },
  ])
})

test('the highest sounding note is kept when a part has harmony under the tune', () => {
  const tune = tuneOf(DECK)
  const top = line(
    tune.map((note) => note.beats),
    tune.map((note) => note.midi!),
  )
  const under = top.flatMap((note) => [
    { ...note, pitch: note.pitch - 4 },
    { ...note, pitch: note.pitch - 9 },
  ])
  expectTune(melodyOf(single([...top, ...under])).notes, tune)

  const held = { tick: 0, duration: 4 * DIVISION - 10, pitch: 79 }
  const low = pitches(14)
  const moving = line(
    low.map(() => 1),
    low,
  )
  const melody = melodyOf(single([held, ...moving]))
  expect(melody.notes.slice(0, 3)).toEqual([
    { midi: 79, beats: 4 },
    { midi: low[4], beats: 1 },
    { midi: low[5], beats: 1 },
  ])
  expect(melody.notes).toHaveLength(11)
})

test('legato notes that overlap a little are still one line', () => {
  const tune = tuneOf(DECK)
  const legato = line(
    tune.map((note) => note.beats),
    tune.map((note) => note.midi!),
  ).map((note) => ({ ...note, duration: note.duration + 50 }))
  const melody = melodyOf(single(legato))
  expect(melody.notes.map((note) => note.midi)).toEqual(tune.map((note) => note.midi))
  expectTune(melody.notes.slice(0, -1), tune.slice(0, -1))
})

test('files with nothing to sing give null', () => {
  const drums = noteEvents(9, line(Array.from({ length: 40 }, () => 1)))
  const onlyDrums = parseMidi(encodeMidi({ format: 1, division: DIVISION, tracks: [{ events: drums }] }))
  expect(analyseMidi(onlyDrums, 'Drums.mid')).toEqual({ melody: null, parts: [], source: null })
  expect(extractMelody(onlyDrums, 'Drums.t0.mid')).toBeNull()

  const few = analyseMidi(parseMidi(single(line([1, 1, 1, 1, 1]))), 'Few.mid')
  expect(few.melody).toBeNull()
  expect(few.parts).toHaveLength(1)
  expect(few.parts[0].chosen).toBe(false)
  expect(few.parts[0].tune).toBeNull()
  expect(few.source).toBeNull()
  expect(extractMelody(parseMidi(single(line([1, 1, 1, 1, 1]))), 'Few.t0.mid')).toBeNull()
  expect(extractMelody(parseMidi(single(line([1, 1, 1, 1, 1]))), 'Few.mid', { track: 0, channel: 1 })).toBeNull()
  expect(extractMelody(parseMidi(single(line([1, 1, 1, 1, 1, 1, 1, 1]))), 'Enough.mid')!.notes).toHaveLength(8)

  const empty = parseMidi(encodeMidi({ format: 1, division: DIVISION, tracks: [{ events: [trackName('Melody')] }] }))
  expect(analyseMidi(empty, 'Empty.mid')).toEqual({ melody: null, parts: [], source: null })
})

test('every part is converted, and one with too few notes is unavailable', () => {
  const midi = parseMidi(arrangeCarol({ song: DECK, names: PART_NAMES, leadBeats: 16 }))
  const parts = convertParts(midi, 'Deck_the Halls.mid')
  expect(parts.map((part) => [part.track, part.channel, part.name, part.program])).toEqual([
    [2, 2, 'Bass', 33],
    [3, 3, 'Chords', 0],
    [4, 5, 'Pad', 89],
    [5, 4, 'Melody', 73],
  ])
  expect(parts.map((part) => part.mono)).toEqual([true, false, true, true])
  expect(parts.map((part) => part.chosen)).toEqual([false, false, false, false])
  expect(parts.map((part) => part.tune !== null)).toEqual([true, true, false, true])

  const [bass, chords, pad, melody] = parts
  expect(pad.notes).toBe(3)
  expectTune(melody.tune!.notes, tuneOf(DECK))
  expect(melody.tune).toMatchObject({ name: 'Deck the Halls', bpm: DECK.bpm, beatsPerBar: 4, track: 5, channel: 4 })

  const bars = midi.tracks[BASS_TRACK].notes.length
  expect(bass.tune!.notes).toHaveLength(bars)
  expect(chords.notes).toBe(bars * 3)
  expect(chords.tune!.notes).toHaveLength(bars)
  expect(bass.tune!.bpm).toBe(100)
  expect(bass.tune!.startBeat).toBe(0)
  for (const tune of [bass.tune!, chords.tune!]) {
    expect(tune.name).toBe('Deck the Halls')
    expect(median(tune.notes)).toBeGreaterThanOrEqual(MEDIAN_LOW)
    expect(median(tune.notes)).toBeLessThanOrEqual(MEDIAN_HIGH)
    for (const note of tune.notes) expect(note.beats).toBeCloseTo(4, 9)
  }
  const top = midi.tracks[3].notes.filter((_, index) => index % 3 === 2).map((note) => note.pitch)
  const moved = chords.tune!.notes.map((note, index) => note.midi! - top[index])
  expect(new Set(moved).size).toBe(1)
  expect(bass.tune!.notes.map((note) => note.midi! % 12)).not.toEqual(chords.tune!.notes.map((note) => note.midi! % 12))
})

test('every channel of a single-track file is converted with its own program', () => {
  const parts = convertParts(parseMidi(arrangeCarol({ song: DECK, format: 0, runningStatus: true })), 'Deck.mid')
  expect(parts.map((part) => [part.track, part.channel, part.program, part.tune !== null])).toEqual([
    [0, 2, 33, true],
    [0, 3, 0, true],
    [0, 4, 73, true],
    [0, 5, 89, false],
  ])
  const bare = convertParts(parseMidi(single(line(Array.from({ length: 12 }, () => 1)))), 'Bare.mid')
  expect(bare[0].program).toBeNull()
})

test('the settings file beats the file name, which beats the automatic choice', () => {
  const midi = parseMidi(arrangeCarol({ song: DECK }))
  const chosen = (file: string, setting?: { track: number; channel: number } | null) => {
    const { melody, parts, source } = analyseMidi(midi, file, setting)
    const marked = parts.filter((part) => part.chosen)
    expect(marked).toHaveLength(1)
    expect([marked[0].track, marked[0].channel]).toEqual([melody!.track, melody!.channel])
    expect(melody).toBe(marked[0].tune)
    return [melody!.track, melody!.channel, source]
  }
  expect(chosen('Deck.mid')).toEqual([MELODY_TRACK, MELODY_CHANNEL, 'automatic'])
  expect(chosen('Deck.mid', null)).toEqual([MELODY_TRACK, MELODY_CHANNEL, 'automatic'])
  expect(chosen('Deck.t3.mid')).toEqual([3, 3, 'file name'])
  expect(chosen('Deck.t3c3.mid')).toEqual([3, 3, 'file name'])
  expect(chosen('Deck.mid', { track: BASS_TRACK, channel: BASS_CHANNEL })).toEqual([BASS_TRACK, BASS_CHANNEL, 'settings'])
  expect(chosen('Deck.t3.mid', { track: BASS_TRACK, channel: BASS_CHANNEL })).toEqual([BASS_TRACK, BASS_CHANNEL, 'settings'])
  expect(chosen('Deck.t3c3.mid', { track: MELODY_TRACK, channel: MELODY_CHANNEL })).toEqual([
    MELODY_TRACK,
    MELODY_CHANNEL,
    'settings',
  ])
})

test('a setting that matches no usable part falls back to the next rule', () => {
  const midi = parseMidi(arrangeCarol({ song: DECK }))
  const pick = (file: string, track: number, channel: number) => {
    const { melody, source } = analyseMidi(midi, file, { track, channel })
    return [melody!.track, melody!.channel, source]
  }
  expect(pick('Deck.t3.mid', 9, 1)).toEqual([3, 3, 'file name'])
  expect(pick('Deck.t3.mid', BASS_TRACK, 7)).toEqual([3, 3, 'file name'])
  expect(pick('Deck.t3.mid', 4, 5)).toEqual([3, 3, 'file name'])
  expect(pick('Deck.t3.mid', 1, 10)).toEqual([3, 3, 'file name'])
  expect(pick('Deck.mid', 9, 1)).toEqual([MELODY_TRACK, MELODY_CHANNEL, 'automatic'])
  expect(pick('Deck.mid', 4, 5)).toEqual([MELODY_TRACK, MELODY_CHANNEL, 'automatic'])
  expect(pick('Deck.t9.mid', 8, 8)).toEqual([MELODY_TRACK, MELODY_CHANNEL, 'automatic'])
  expect(pick('Deck.t4.mid', 4, 5)).toEqual([MELODY_TRACK, MELODY_CHANNEL, 'automatic'])
})

test('choosing again from converted parts does not convert or change them', () => {
  const parts = convertParts(parseMidi(arrangeCarol({ song: DECK })), 'Deck.mid')
  const first = selectPart(parts, 'Deck.mid')
  const second = selectPart(first.parts, 'Deck.mid', { track: 3, channel: 3 })
  const third = selectPart(second.parts, 'Deck.mid', null)
  expect(parts.every((part) => !part.chosen)).toBe(true)
  expect(first.parts.map((part) => part.chosen)).toEqual([false, false, false, true])
  expect(second.parts.map((part) => part.chosen)).toEqual([false, true, false, false])
  expect(third.parts.map((part) => part.chosen)).toEqual([false, false, false, true])
  expect(second.melody).toBe(parts[1].tune)
  expect(third.melody).toBe(parts[3].tune)
  expect(third.parts.map((part) => part.tune)).toEqual(parts.map((part) => part.tune))
})
