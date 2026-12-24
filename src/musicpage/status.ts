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
