import { parseSong, type Note, type Song } from './songs'

export interface FixtureEvent {
  tick: number
  bytes: number[]
}

export interface FixtureTrack {
  events: FixtureEvent[]
}

export interface FixtureFile {
  format: number
  division: number
  tracks: FixtureTrack[]
  runningStatus?: boolean
}

export interface FixtureNote {
  tick: number
  duration: number
  pitch: number
}

export type PartName = 'drums' | 'bass' | 'chords' | 'pad' | 'melody'

export const PART_NAMES: Record<PartName, string> = {
  drums: 'Drums',
  bass: 'Bass',
  chords: 'Chords',
  pad: 'Pad',
  melody: 'Melody',
}

export interface Arrangement {
  song: Song
  format?: 0 | 1
  division?: number
  leadBeats?: number
  introBars?: number
  repeats?: number
  transpose?: number
  gapTicks?: number
  names?: Partial<Record<PartName, string>>
  melodyOnly?: boolean
  laterTempo?: boolean
  runningStatus?: boolean
  zeroVelocityOff?: boolean
}

export const MELODY_TRACK = 5
export const MELODY_CHANNEL = 4
export const BASS_TRACK = 2
export const BASS_CHANNEL = 2
export const FIRST_TEMPO_BPM = 100

const DRUMS = 9
const BASS = BASS_CHANNEL - 1
const CHORDS = 2
const PAD = 4
const MELODY = MELODY_CHANNEL - 1

export function varint(value: number): number[] {
  const bytes = [value & 0x7f]
  for (let rest = value >>> 7; rest > 0; rest >>>= 7) bytes.unshift((rest & 0x7f) | 0x80)
  return bytes
}

const u16 = (value: number) => [(value >> 8) & 0xff, value & 0xff]
const u32 = (value: number) => [(value >>> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]
const ascii = (text: string) => Array.from(text, (char) => char.charCodeAt(0))

export function chunk(id: string, body: number[]): number[] {
  return [...ascii(id), ...u32(body.length), ...body]
}

export function meta(tick: number, type: number, data: number[]): FixtureEvent {
  return { tick, bytes: [0xff, type, ...varint(data.length), ...data] }
}

export function trackName(name: string): FixtureEvent {
  return meta(0, 0x03, ascii(name))
}

export function tempo(tick: number, bpm: number): FixtureEvent {
  const micros = Math.round(60_000_000 / bpm)
  return meta(tick, 0x51, [(micros >> 16) & 0xff, (micros >> 8) & 0xff, micros & 0xff])
}

export function timeSignature(tick: number, numerator: number, denominator: number): FixtureEvent {
  return meta(tick, 0x58, [numerator, Math.log2(denominator), 24, 8])
}

export function sysex(tick: number, data: number[]): FixtureEvent {
  return { tick, bytes: [0xf0, ...varint(data.length + 1), ...data, 0xf7] }
}

export function channelEvent(tick: number, status: number, channel: number, ...data: number[]): FixtureEvent {
  return { tick, bytes: [status | channel, ...data] }
}

export function noteEvents(channel: number, notes: FixtureNote[], zeroVelocityOff = false): FixtureEvent[] {
  return notes.flatMap((note) => [
    channelEvent(note.tick, 0x90, channel, note.pitch, 96),
    zeroVelocityOff
      ? channelEvent(note.tick + note.duration, 0x90, channel, note.pitch, 0)
      : channelEvent(note.tick + note.duration, 0x80, channel, note.pitch, 64),
  ])
}

function isNoteEnd(event: FixtureEvent): boolean {
  const kind = event.bytes[0] & 0xf0
  return kind === 0x80 || (kind === 0x90 && event.bytes[2] === 0)
}

export function encodeTrack(track: FixtureTrack, runningStatus = false): number[] {
  const events = track.events
    .map((event, order) => ({ event, order }))
    .sort((a, b) => a.event.tick - b.event.tick || Number(isNoteEnd(b.event)) - Number(isNoteEnd(a.event)) || a.order - b.order)
    .map(({ event }) => event)
  const body: number[] = []
  let tick = 0
  let status = 0
  for (const event of events) {
    body.push(...varint(event.tick - tick))
    tick = event.tick
    const first = event.bytes[0]
    if (first >= 0xf0) {
      status = 0
      body.push(...event.bytes)
    } else if (runningStatus && first === status) {
      body.push(...event.bytes.slice(1))
    } else {
      status = first
      body.push(...event.bytes)
    }
  }
  body.push(0, 0xff, 0x2f, 0)
  return chunk('MTrk', body)
}

export function encodeMidi(file: FixtureFile): Uint8Array {
  const header = chunk('MThd', [...u16(file.format), ...u16(file.tracks.length), ...u16(file.division)])
  return Uint8Array.from([...header, ...file.tracks.flatMap((track) => encodeTrack(track, file.runningStatus))])
}

export function tuneOf(song: Song, repeats = 1): Note[] {
  const once = parseSong(song)
  const notes = Array.from({ length: repeats }, () => once).flat()
  while (notes.length > 0 && notes[notes.length - 1].midi === null) notes.pop()
  return notes
}

export function tuneBeats(notes: Note[]): number {
  return notes.reduce((total, note) => total + note.beats, 0)
}

function pitchAt(tune: Note[], beat: number): number | null {
  let at = 0
  for (const note of tune) {
    if (beat < at + note.beats - 1e-9) return note.midi
    at += note.beats
  }
  return null
}

export function arrangeCarol(options: Arrangement): Uint8Array {
  const { song } = options
  const format = options.format ?? 1
  const division = options.division ?? 480
  const gap = options.gapTicks ?? Math.round(division / 32)
  const tune = tuneOf(song, options.repeats ?? 1)
  const bar = song.beatsPerBar
  const introBeats = options.melodyOnly ? 0 : (options.introBars ?? 2) * bar
  const backingStart = (options.leadBeats ?? 0) * division
  const melodyStart = backingStart + introBeats * division
  const total = tuneBeats(tune)

  const melody: FixtureNote[] = []
  let at = melodyStart
  for (const note of tune) {
    const length = Math.round(note.beats * division)
    if (note.midi !== null) {
      melody.push({ tick: at, duration: length - gap, pitch: note.midi + (options.transpose ?? 0) })
    }
    at += length
  }

  const bass: FixtureNote[] = []
  const chords: FixtureNote[] = []
  const drums: FixtureNote[] = []
  const bars = Math.ceil((introBeats + total) / bar)
  for (let index = 0; index < bars; index++) {
    const tick = backingStart + index * bar * division
    const root = pitchAt(tune, Math.max(0, index * bar - introBeats))
    if (root !== null) {
      const length = bar * division - gap
      bass.push({ tick, duration: length, pitch: 36 + (root % 12) })
      for (const step of [0, 4, 7]) chords.push({ tick, duration: length, pitch: 55 + ((root + 5) % 12) + step })
    }
    for (let beat = 0; beat < bar * 2; beat++) {
      const source = tune[(index * bar * 2 + beat) % tune.length].midi ?? 60
      drums.push({ tick: tick + (beat * division) / 2, duration: division / 4, pitch: source })
    }
  }
  const third = Math.floor((bars * bar * division) / 3)
  const pad: FixtureNote[] = [0, 1, 2].map((index) => ({
    tick: backingStart + index * third,
    duration: third - gap,
    pitch: 64 + index * 3,
  }))

  const conductor: FixtureEvent[] = [
    tempo(0, FIRST_TEMPO_BPM),
    timeSignature(0, bar, 4),
    meta(0, 0x01, ascii('generated fixture')),
    meta(0, 0x7f, [0, 1, 2]),
    sysex(0, [0x7e, 0x7f, 0x09, 0x01]),
    tempo(melodyStart, song.bpm),
  ]
  if (options.laterTempo) conductor.push(tempo(melodyStart + Math.floor(total / 2) * division, song.bpm / 2))

  const zero = options.zeroVelocityOff
  const part = (channel: number, program: number, notes: FixtureNote[]): FixtureEvent[] => [
    channelEvent(0, 0xc0, channel, program),
    channelEvent(0, 0xb0, channel, 7, 100),
    channelEvent(0, 0xe0, channel, 0, 64),
    channelEvent(backingStart, 0xd0, channel, 40),
    channelEvent(backingStart, 0xa0, channel, 60, 30),
    ...noteEvents(channel, notes, zero),
  ]
  const melodyPart = part(MELODY, 73, melody)
  const named = (name: PartName, events: FixtureEvent[]) => {
    const label = options.names?.[name]
    return label ? [trackName(label), ...events] : events
  }

  if (options.melodyOnly) {
    return encodeMidi({
      format,
      division,
      runningStatus: options.runningStatus,
      tracks: format === 0 ? [{ events: [...conductor, ...melodyPart] }] : [{ events: conductor }, { events: melodyPart }],
    })
  }

  const backing = [
    named('drums', part(DRUMS, 0, drums)),
    named('bass', part(BASS, 33, bass)),
    named('chords', part(CHORDS, 0, chords)),
    named('pad', part(PAD, 89, pad)),
    named('melody', melodyPart),
  ]
  return encodeMidi({
    format,
    division,
    runningStatus: options.runningStatus,
    tracks:
      format === 0
        ? [{ events: [...conductor, ...backing.flat()] }]
        : [{ events: [trackName(song.name), ...conductor] }, ...backing.map((events) => ({ events }))],
  })
}
