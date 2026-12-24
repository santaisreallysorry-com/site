import type { MidiFile, MidiNote } from './midi'
import type { Note } from './songs'

const UNITS_PER_BEAT = 12
export const MAX_SECONDS = 240
const MIN_BPM = 50
const MAX_BPM = 220
export const MEDIAN_LOW = 62
export const MEDIAN_HIGH = 79

const DRUM_CHANNEL = 9
const MIN_NOTES = 8
const MELODY_WORDS = /melod|vocal|voice|lead|vox|solo/i
const BACKING_WORDS = /bass|drum|perc|chord|pad|rhythm|accomp/i
const SING_LOW = 55
const SING_HIGH = 88
const DEFAULT_TEMPO = 500000
const HELD_UNITS = 2
const REST_SLIVER_UNITS = 2
const NOTE_SLIVER_UNITS = 1
const ACTIVITY_BUCKETS = 512

export interface MidiFileName {
  name: string
  track: number | null
  channel: number | null
}

export interface MidiPart {
  track: number
  channel: number
  name: string | null
  notes: number
  low: number
  high: number
  score: number
  chosen: boolean
}

export interface Melody {
  name: string
  bpm: number
  beatsPerBar: number
  startBeat: number
  notes: Note[]
  track: number
  channel: number
}

export interface MidiAnalysis {
  melody: Melody | null
  parts: MidiPart[]
}

interface Candidate {
  track: number
  channel: number
  name: string | null
  notes: MidiNote[]
  low: number
  high: number
  score: number
}

interface Span {
  start: number
  end: number
  pitch: number
}

export function readFileName(file: string): MidiFileName {
  const stem = file.replace(/^.*[/\\]/, '').replace(/\.midi?$/i, '')
  const forced = /^(.*)\.t(\d+)(?:c(\d+))?$/i.exec(stem)
  const title = (forced ? forced[1] : stem)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return {
    name: title.length > 0 ? title : 'Untitled',
    track: forced ? Number(forced[2]) : null,
    channel: forced?.[3] ? Number(forced[3]) : null,
  }
}

function scorePart(notes: MidiNote[], name: string | null, division: number, start: number, end: number): number {
  const length = Math.max(1, end - start)
  const bucket = Math.max(division * 4, length / ACTIVITY_BUCKETS)
  const active = new Set<number>()
  let total = 0
  let union = 0
  let reach = -Infinity
  let pitches = 0
  let low = 127
  let high = 0
  for (const note of notes) {
    const from = note.tick
    const to = from + Math.max(1, note.duration)
    total += to - from
    if (to > reach) {
      union += to - Math.max(from, reach)
      reach = to
    }
    pitches += note.pitch
    low = Math.min(low, note.pitch)
    high = Math.max(high, note.pitch)
    const last = Math.floor((to - 1 - start) / bucket)
    for (let at = Math.floor((from - start) / bucket); at <= last; at++) active.add(at)
  }
  const overlap = 1 - union / total
  const mean = pitches / notes.length
  const outside = mean < SING_LOW ? SING_LOW - mean : mean > SING_HIGH ? mean - SING_HIGH : 0
  const span = high - low
  const perBeat = notes.length / Math.max(1, length / division)
  const activity = active.size / Math.ceil(length / bucket)

  let score = 0
  if (name && MELODY_WORDS.test(name)) score += 100
  if (name && BACKING_WORDS.test(name)) score -= 30
  score += 40 * (1 - Math.min(1, overlap * 2.5))
  score += 25 * Math.min(1, notes.length / 40)
  if (perBeat > 4) score -= 15
  if (perBeat < 0.3) score -= 20
  score += Math.max(-25, 25 - 2.5 * outside)
  score += span < 4 || span > 36 ? -10 : span <= 24 ? 10 : 0
  score += 25 * Math.min(1, activity)
  return score
}

function collectParts(midi: MidiFile): Candidate[] {
  const candidates: Candidate[] = []
  for (const track of midi.tracks) {
    const channels = new Map<number, MidiNote[]>()
    for (const note of track.notes) {
      if (note.channel === DRUM_CHANNEL) continue
      const notes = channels.get(note.channel)
      if (notes) notes.push(note)
      else channels.set(note.channel, [note])
    }
    for (const channel of [...channels.keys()].sort((a, b) => a - b)) {
      const notes = channels.get(channel)!
      candidates.push({
        track: track.index,
        channel: channel + 1,
        name: track.name,
        notes,
        low: notes.reduce((least, note) => Math.min(least, note.pitch), 127),
        high: notes.reduce((most, note) => Math.max(most, note.pitch), 0),
        score: 0,
      })
    }
  }
  let start = Infinity
  let end = -Infinity
  for (const candidate of candidates) {
    for (const note of candidate.notes) {
      start = Math.min(start, note.tick)
      end = Math.max(end, note.tick + note.duration)
    }
  }
  for (const candidate of candidates) {
    candidate.score = scorePart(candidate.notes, candidate.name, midi.division, start, end)
  }
  return candidates
}

function skyline(notes: MidiNote[], unit: number): Span[] {
  const spans = notes.map((note): Span => {
    const start = Math.round(note.tick / unit)
    return { start, end: Math.max(start + 1, Math.round((note.tick + note.duration) / unit)), pitch: note.pitch }
  })
  const tiny = (span: Span) => Number(span.end - span.start <= NOTE_SLIVER_UNITS)
  spans.sort((a, b) => a.start - b.start || tiny(a) - tiny(b) || b.pitch - a.pitch || b.end - a.end)
  const line: Span[] = []
  for (const span of spans) {
    const current = line[line.length - 1]
    if (current) {
      if (span.start === current.start) continue
      if (current.pitch > span.pitch && current.end - span.start > HELD_UNITS) continue
      if (current.end > span.start) current.end = span.start
    }
    line.push(span)
  }
  return line
}

function mergeSlivers(line: Span[]): Span[] {
  const tiny = line.map((span) => span.end - span.start <= NOTE_SLIVER_UNITS)
  const merged: Span[] = []
  for (let i = 0; i < line.length; i++) {
    const span = line[i]
    const next = line[i + 1]
    if (next && tiny[i] && next.start <= span.end) {
      next.start = span.start
      continue
    }
    if (next && next.start > span.end && next.start - span.end <= REST_SLIVER_UNITS) span.end = next.start
    merged.push(span)
  }
  return merged
}

function tempoAt(midi: MidiFile, tick: number): number {
  let micros = DEFAULT_TEMPO
  for (const tempo of midi.tempos) {
    if (tempo.tick > tick) break
    micros = tempo.microsPerBeat
  }
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(60_000_000_000 / micros) / 1000))
}

function barAt(midi: MidiFile, tick: number): { beats: number; from: number } {
  let quarters = 4
  let from = 0
  for (const signature of midi.timeSignatures) {
    if (signature.tick > tick) break
    quarters = (signature.numerator * 4) / signature.denominator
    from = signature.tick
  }
  const whole = (value: number) => Number.isInteger(value) && value >= 1 && value <= 16
  return { beats: [quarters, quarters * 2, quarters * 4].find(whole) ?? 4, from }
}

function octaveShift(line: Span[]): number {
  const pitches = line.map((span) => span.pitch).sort((a, b) => a - b)
  const median = pitches[Math.floor(pitches.length / 2)]
  let shift = 0
  while (median + shift < MEDIAN_LOW) shift += 12
  while (median + shift > MEDIAN_HIGH) shift -= 12
  return shift
}

function buildMelody(midi: MidiFile, part: Candidate, name: string): Melody | null {
  const unit = midi.division / UNITS_PER_BEAT
  const line = mergeSlivers(skyline(part.notes, unit))
  if (line.length === 0) return null

  const firstTick = part.notes[0].tick + unit / 2
  const bpm = tempoAt(midi, firstTick)
  const bar = barAt(midi, firstTick)
  const shift = octaveShift(line)
  const origin = line[0].start
  const limit = origin + Math.floor(((MAX_SECONDS * bpm) / 60) * UNITS_PER_BEAT)
  const barUnits = bar.beats * UNITS_PER_BEAT
  const phase = (origin - Math.round(bar.from / unit)) % barUnits

  const notes: Note[] = []
  let cursor = origin
  for (const span of line) {
    if (span.start >= limit) break
    if (span.start > cursor) notes.push({ midi: null, beats: (span.start - cursor) / UNITS_PER_BEAT })
    const end = Math.min(span.end, limit)
    notes.push({ midi: span.pitch + shift, beats: (end - span.start) / UNITS_PER_BEAT })
    cursor = end
  }

  return {
    name,
    bpm,
    beatsPerBar: bar.beats,
    startBeat: ((phase + barUnits) % barUnits) / UNITS_PER_BEAT,
    notes,
    track: part.track,
    channel: part.channel,
  }
}

export function analyseMidi(midi: MidiFile, file: string): MidiAnalysis {
  const wanted = readFileName(file)
  const candidates = collectParts(midi)
  const forced = candidates.filter(
    (part) => part.track === wanted.track && (wanted.channel === null || part.channel === wanted.channel),
  )
  const pool = forced.length > 0 ? forced : candidates.filter((part) => part.notes.length >= MIN_NOTES)
  let chosen: Candidate | null = null
  for (const part of pool) if (!chosen || part.score > chosen.score) chosen = part
  const melody = chosen ? buildMelody(midi, chosen, wanted.name) : null
  return {
    melody,
    parts: candidates.map((part) => ({
      track: part.track,
      channel: part.channel,
      name: part.name,
      notes: part.notes.length,
      low: part.low,
      high: part.high,
      score: Math.round(part.score * 10) / 10,
      chosen: melody !== null && part === chosen,
    })),
  }
}

export function extractMelody(midi: MidiFile, file: string): Melody | null {
  return analyseMidi(midi, file).melody
}
