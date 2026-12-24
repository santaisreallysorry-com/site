import type { MidiPart } from '../audio/midiMelody'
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

export function fileForPart(file: string, part: Pick<MidiPart, 'track' | 'channel'>): string {
  const extension = /\.midi?$/i.exec(file)?.[0] ?? '.mid'
  const stem = file.replace(/\.midi?$/i, '').replace(/\.t\d+(c\d+)?$/i, '')
  return `${stem}${partSuffix(part)}${extension}`
}
