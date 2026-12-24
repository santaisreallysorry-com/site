import type { PartSettings } from '../audio/midiLibrary'
import type { ChoiceSource, MidiPart } from '../audio/midiMelody'
import type { Playing, Voice } from '../audio/music'

export const VOICE_LABELS: Record<Voice, string> = {
  bells: 'Bells',
  chip: 'Chiptune',
  flute: 'Flute',
}

export function statusText(playing: Playing | null): string {
  return playing ? `${playing.name} · ${VOICE_LABELS[playing.voice]}` : 'Nothing playing'
}

export function isPlaying(playing: Playing | null, index: number, voice?: Voice): boolean {
  if (!playing || playing.index !== index) return false
  return voice === undefined || playing.voice === voice
}

const PITCH_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export function pitchName(midi: number): string {
  return `${PITCH_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`
}

export function partRange(part: Pick<MidiPart, 'low' | 'high'>): string {
  return part.low === part.high ? pitchName(part.low) : `${pitchName(part.low)}–${pitchName(part.high)}`
}

export function partSuffix(part: Pick<MidiPart, 'track' | 'channel'>): string {
  return `.t${part.track}c${part.channel}`
}

export function partTitle(part: Pick<MidiPart, 'track' | 'channel'>): string {
  return `Track ${part.track} · channel ${part.channel}`
}

const PROGRAM_FAMILIES = [
  'Piano',
  'Chromatic percussion',
  'Organ',
  'Guitar',
  'Bass',
  'Strings',
  'Ensemble',
  'Brass',
  'Reed',
  'Pipe',
  'Synth lead',
  'Synth pad',
  'Synth effects',
  'Ethnic',
  'Percussive',
  'Sound effects',
]

export function programLabel(program: number | null): string {
  const family = program === null ? undefined : PROGRAM_FAMILIES[program >> 3]
  return program === null || family === undefined ? 'No program' : `Program ${program + 1} (${family})`
}

export function partDetails(part: Pick<MidiPart, 'program' | 'notes' | 'low' | 'high' | 'mono'>): string[] {
  return [
    programLabel(part.program),
    part.notes === 1 ? '1 note' : `${part.notes} notes`,
    partRange(part),
    part.mono ? 'One note at a time' : 'Several notes at once',
  ]
}

export function sourceText(source: ChoiceSource | null): string {
  if (source === 'settings') return 'chosen in parts.json'
  if (source === 'file name') return 'set by the file name'
  return source === 'automatic' ? 'picked automatically' : 'no part can be used'
}

export function settingsJson(settings: PartSettings): string {
  const sorted: PartSettings = {}
  for (const file of Object.keys(settings).sort((a, b) => a.localeCompare(b))) sorted[file] = settings[file]
  return `${JSON.stringify(sorted, null, 2)}\n`
}
