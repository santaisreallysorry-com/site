import { expect, test } from 'vitest'
import { parseMidi, type MidiFile } from './midi'
import {
  FIRST_TEMPO_BPM,
  MELODY_CHANNEL,
  MELODY_TRACK,
  PART_NAMES,
  arrangeCarol,
  channelEvent,
  chunk,
  encodeMidi,
  noteEvents,
  tempo,
  tuneOf,
  varint,
} from './midiFixtures'
import { analyseMidi } from './midiMelody'
import { SONGS } from './songs'

const DECK = SONGS[1]
const SILENT = SONGS[4]

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function outcome(bytes: Uint8Array): MidiFile | Error {
  try {
    return parseMidi(bytes)
  } catch (error) {
    expect(error).toBeInstanceOf(Error)
    return error as Error
  }
}

function header(format: number, tracks: number, division: number): number[] {
  return chunk('MThd', [0, format, 0, tracks, (division >> 8) & 0xff, division & 0xff])
}

test('the test encoder writes variable-length numbers the standard way', () => {
  expect(varint(0)).toEqual([0])
  expect(varint(0x7f)).toEqual([0x7f])
  expect(varint(0x80)).toEqual([0x81, 0x00])
  expect(varint(0x3fff)).toEqual([0xff, 0x7f])
  expect(varint(0x200000)).toEqual([0x81, 0x80, 0x80, 0x00])
})

test('a format 1 file gives its tracks, names, tempos and time signature', () => {
  const midi = parseMidi(arrangeCarol({ song: DECK, names: PART_NAMES, leadBeats: 8 }))
  expect(midi.format).toBe(1)
  expect(midi.division).toBe(480)
  expect(midi.tracks.map((track) => track.index)).toEqual([0, 1, 2, 3, 4, 5])
  expect(midi.tracks.map((track) => track.name)).toEqual([DECK.name, 'Drums', 'Bass', 'Chords', 'Pad', 'Melody'])
  expect(midi.tracks[0].notes).toEqual([])
  expect(midi.tracks.map((track) => track.programs)).toEqual([
    [],
    [{ tick: 0, channel: 9, program: 0 }],
    [{ tick: 0, channel: 1, program: 33 }],
    [{ tick: 0, channel: 2, program: 0 }],
    [{ tick: 0, channel: 4, program: 89 }],
    [{ tick: 0, channel: 3, program: 73 }],
  ])

  const melodyStart = (8 + 2 * DECK.beatsPerBar) * 480
  expect(midi.tempos).toEqual([
    { tick: 0, microsPerBeat: Math.round(60_000_000 / FIRST_TEMPO_BPM) },
    { tick: melodyStart, microsPerBeat: Math.round(60_000_000 / DECK.bpm) },
  ])
  expect(midi.timeSignatures).toEqual([{ tick: 0, numerator: 4, denominator: 4 }])

  const tune = tuneOf(DECK)
  const melody = midi.tracks[MELODY_TRACK].notes
  expect(melody.map((note) => note.pitch)).toEqual(tune.map((note) => note.midi))
  expect(new Set(melody.map((note) => note.channel))).toEqual(new Set([MELODY_CHANNEL - 1]))
  expect(melody[0]).toEqual({ tick: melodyStart, duration: 1.5 * 480 - 15, pitch: 67, velocity: 96, channel: 3 })
  expect(melody[1].tick).toBe(melodyStart + 1.5 * 480)
  expect(new Set(midi.tracks[1].notes.map((note) => note.channel))).toEqual(new Set([9]))
  expect(midi.tracks[3].notes.length).toBe(midi.tracks[2].notes.length * 3)
})

test('a time signature other than four-four is read', () => {
  const midi = parseMidi(arrangeCarol({ song: SILENT }))
  expect(midi.timeSignatures).toEqual([{ tick: 0, numerator: 3, denominator: 4 }])
})

test('a format 0 file keeps every channel in its single track', () => {
  const multi = parseMidi(arrangeCarol({ song: DECK }))
  const single = parseMidi(arrangeCarol({ song: DECK, format: 0 }))
  expect(single.format).toBe(0)
  expect(single.tracks).toHaveLength(1)
  expect(single.tempos).toEqual(multi.tempos)
  expect(new Set(single.tracks[0].notes.map((note) => note.channel))).toEqual(new Set([1, 2, 3, 4, 9]))
  const key = (note: { tick: number; pitch: number; channel: number }) => `${note.tick}:${note.channel}:${note.pitch}`
  const expected = multi.tracks.flatMap((track) => track.notes)
  expect(single.tracks[0].notes).toHaveLength(expected.length)
  expect(single.tracks[0].notes.map(key).sort()).toEqual(expected.map(key).sort())
})

test('running status gives the same notes from fewer bytes', () => {
  const plain = arrangeCarol({ song: DECK, zeroVelocityOff: true })
  const packed = arrangeCarol({ song: DECK, zeroVelocityOff: true, runningStatus: true })
  expect(packed.length).toBeLessThan(plain.length * 0.8)
  expect(parseMidi(packed)).toEqual(parseMidi(plain))
  expect(parseMidi(arrangeCarol({ song: DECK, format: 0, runningStatus: true }))).toEqual(
    parseMidi(arrangeCarol({ song: DECK, format: 0 })),
  )
})

test('a note-on with velocity 0 ends a note', () => {
  const plain = parseMidi(arrangeCarol({ song: DECK }))
  const zero = parseMidi(arrangeCarol({ song: DECK, zeroVelocityOff: true, runningStatus: true }))
  expect(zero).toEqual(plain)
})

test('hand-written bytes with running status and velocity 0 parse to two notes', () => {
  const track = [
    0x00, 0xff, 0x03, 0x04, 0x4c, 0x65, 0x61, 0x64, 0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, 0x00, 0xc3, 0x49, 0x00,
    0x93, 0x3c, 0x40, 0x60, 0x3c, 0x00, 0x00, 0x3e, 0x40, 0x81, 0x40, 0x3e, 0x00, 0x00, 0xff, 0x2f, 0x00,
  ]
  const midi = parseMidi(Uint8Array.from([...header(0, 1, 96), ...chunk('MTrk', track)]))
  expect(midi.tracks[0].name).toBe('Lead')
  expect(midi.tracks[0].programs).toEqual([{ tick: 0, channel: 3, program: 0x49 }])
  expect(midi.tempos).toEqual([{ tick: 0, microsPerBeat: 500000 }])
  expect(midi.tracks[0].notes).toEqual([
    { tick: 0, duration: 96, pitch: 60, velocity: 64, channel: 3 },
    { tick: 96, duration: 192, pitch: 62, velocity: 64, channel: 3 },
  ])
})

test('an ArrayBuffer is accepted as well as bytes', () => {
  const bytes = arrangeCarol({ song: DECK, melodyOnly: true })
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  expect(parseMidi(buffer)).toEqual(parseMidi(bytes))
})

test('unknown chunks, sysex and unknown meta events are skipped', () => {
  const events = [
    { tick: 0, bytes: [0xf0, 0x03, 0x7e, 0x09, 0xf7] },
    { tick: 0, bytes: [0xf7, 0x02, 0x01, 0x02] },
    { tick: 0, bytes: [0xff, 0x7f, 0x02, 0x90, 0x3c] },
    { tick: 0, bytes: [0xff, 0x21, 0x01, 0x00] },
    ...noteEvents(0, [{ tick: 10, duration: 20, pitch: 72 }]),
  ]
  const whole = encodeMidi({ format: 1, division: 96, tracks: [{ events }] })
  const bytes = Uint8Array.from([...whole.slice(0, 14), ...chunk('XFIH', [1, 2, 3, 4, 5]), ...whole.slice(14)])
  const midi = parseMidi(bytes)
  expect(midi.tracks).toHaveLength(1)
  expect(midi.tracks[0].notes).toEqual([{ tick: 10, duration: 20, pitch: 72, velocity: 96, channel: 0 }])
})

test('a note that is never released ends where its track ends', () => {
  const events = [channelEvent(0, 0x90, 0, 64, 90), tempo(240, 120)]
  const midi = parseMidi(encodeMidi({ format: 0, division: 96, tracks: [{ events }] }))
  expect(midi.tracks[0].notes).toEqual([{ tick: 0, duration: 240, pitch: 64, velocity: 90, channel: 0 }])
})

test('SMPTE time division is rejected with a clear error', () => {
  const bytes = Uint8Array.from([...header(1, 1, 0xe728), ...chunk('MTrk', [0, 0xff, 0x2f, 0])])
  expect(() => parseMidi(bytes)).toThrow(/SMPTE/)
})

test('other broken headers are rejected', () => {
  const end = chunk('MTrk', [0, 0xff, 0x2f, 0])
  expect(() => parseMidi(Uint8Array.from([...header(2, 1, 96), ...end]))).toThrow(/format 2/)
  expect(() => parseMidi(Uint8Array.from([...header(1, 1, 0), ...end]))).toThrow(/division/)
  expect(() => parseMidi(Uint8Array.from(header(1, 0, 96)))).toThrow(/Not a MIDI file|no tracks/)
  expect(() => parseMidi(Uint8Array.from([...header(1, 0, 96), 0, 0]))).toThrow(/no tracks/)
  expect(() => parseMidi(new Uint8Array(0))).toThrow(/Not a MIDI file/)
  expect(() => parseMidi(new TextEncoder().encode('<!doctype html><html></html>'))).toThrow(/Not a MIDI file/)
  expect(() => parseMidi(Uint8Array.from([...header(0, 1, 96), ...chunk('MTrk', [0, 0x3c, 0x40])]))).toThrow(/status/)
  const endless = [0x81, 0x80, 0x80, 0x80, 0x80, 0x00]
  expect(() => parseMidi(Uint8Array.from([...header(0, 1, 96), ...chunk('MTrk', endless)]))).toThrow(/variable-length/)
})

test('every truncation of a real file gives an Error or a result, never a hang', () => {
  const bytes = arrangeCarol({ song: DECK, format: 1, runningStatus: true }).slice(0, 900)
  let errors = 0
  for (let length = 0; length < bytes.length; length++) {
    if (outcome(bytes.slice(0, length)) instanceof Error) errors += 1
  }
  expect(errors).toBeGreaterThan(bytes.length * 0.9)

  const whole = arrangeCarol({ song: DECK, format: 0 })
  for (const cut of [1, 2, 3, 4, 5, 9, 17, 100]) {
    expect(outcome(whole.slice(0, whole.length - cut))).toBeInstanceOf(Error)
  }
})

test('garbage and corrupted files give an Error or a result, never a hang', () => {
  const random = seeded(2026)
  const byte = () => Math.floor(random() * 256)
  let parsed = 0

  for (let round = 0; round < 300; round++) {
    const noise = Uint8Array.from({ length: Math.floor(random() * 200) }, byte)
    expect(outcome(noise)).toBeInstanceOf(Error)
  }

  for (let round = 0; round < 600; round++) {
    const body = Array.from({ length: 1 + Math.floor(random() * 120) }, byte)
    const result = outcome(Uint8Array.from([...header(round % 2, 1, 96), ...chunk('MTrk', body)]))
    if (!(result instanceof Error)) {
      parsed += 1
      expect(() => analyseMidi(result, 'noise.mid')).not.toThrow()
    }
  }

  const good = arrangeCarol({ song: DECK, format: 0, runningStatus: true })
  for (let round = 0; round < 400; round++) {
    const bad = good.slice()
    for (let flips = 0; flips < 1 + (round % 6); flips++) bad[Math.floor(random() * bad.length)] = byte()
    const result = outcome(bad)
    if (!(result instanceof Error)) {
      parsed += 1
      expect(() => analyseMidi(result, 'corrupt.mid')).not.toThrow()
    }
  }
  expect(parsed).toBeGreaterThan(0)
})
