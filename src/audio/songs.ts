export interface Song {
  name: string
  bpm: number
  beatsPerBar: number
  score: string
  notes?: Note[]
  startBeat?: number
}

export interface Note {
  midi: number | null
  beats: number
}

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

const JINGLE_CHORUS_A =
  'E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:.5 | E5:4 | F5:1 F5:1 F5:1.5 F5:.5 | F5:1 E5:1 E5:1 E5:.5 E5:.5'
const DECK_LINE =
  'G4:1.5 F4:.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4:1 B3:1 C4:2'
const WISH_VERSE =
  'D4:1 | G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 | A4:1 A4:.5 B4:.5 A4:.5 G4:.5 | F#4:1 D4:1 D4:1 | B4:1 B4:.5 C5:.5 B4:.5 A4:.5 | G4:1 E4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2'
const WENCESLAS_LINE = 'G4:1 G4:1 G4:1 A4:1 | G4:1 G4:1 D4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2'
const ANGELS_VERSE = 'A4:1 A4:1 A4:1 C5:1 | C5:1.5 Bb4:.5 A4:2 | A4:1 G4:1 A4:1 C5:1 | A4:1.5 G4:.5 F4:2'
const ANGELS_GLORIA =
  'C5:2 D5:.5 C5:.5 Bb4:.5 A4:.5 | Bb4:2 C5:.5 Bb4:.5 A4:.5 G4:.5 | A4:2 Bb4:.5 A4:.5 G4:.5 F4:.5 | G4:1.5 C4:.5 C4:2 | F4:1 G4:1 A4:1 Bb4:1 | A4:2 G4:2'
const NOEL_LINE =
  'E4:.5 D4:.5 | C4:1.5 D4:.5 E4:.5 F4:.5 | G4:2 A4:.5 B4:.5 | C5:1 B4:1 A4:1 | G4:2 A4:.5 B4:.5 | C5:1 B4:1 A4:1 | G4:1 A4:1 B4:1 | C5:1 G4:1 F4:1 | E4:2'
const SILENT_OPEN = 'G4:1.5 A4:.5 G4:1 | E4:3 | G4:1.5 A4:.5 G4:1 | E4:3'
const SILENT_MIDDLE = 'A4:2 A4:1 | C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 | E4:3'

export const SONGS: Song[] = [
  {
    name: 'Jingle Bells',
    bpm: 196,
    beatsPerBar: 4,
    score: [
      'G4:1 E5:1 D5:1 C5:1 | G4:3 G4:.5 G4:.5 | G4:1 E5:1 D5:1 C5:1 | A4:4 | A4:1 F5:1 E5:1 D5:1 | B4:4 | G5:1 G5:1 F5:1 D5:1 | E5:4',
      'G4:1 E5:1 D5:1 C5:1 | G4:4 | G4:1 E5:1 D5:1 C5:1 | A4:3 A4:1 | A4:1 F5:1 E5:1 D5:1 | G5:1 G5:1 G5:1 G5:1 | A5:1 G5:1 F5:1 D5:1 | C5:2 G5:2',
      `${JINGLE_CHORUS_A} | E5:1 D5:1 D5:1 E5:1 | D5:2 G5:2`,
      `${JINGLE_CHORUS_A} | G5:1 G5:1 F5:1 D5:1 | C5:4`,
    ].join(' | '),
  },
  {
    name: 'Deck the Halls',
    bpm: 160,
    beatsPerBar: 4,
    score: [
      DECK_LINE,
      DECK_LINE,
      'D4:1.5 E4:.5 F4:1 D4:1 | E4:1.5 F4:.5 G4:1 D4:1 | E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 | B4:1 A4:1 G4:2',
      'G4:1.5 F4:.5 E4:1 D4:1 | C4:1 D4:1 E4:1 C4:1 | A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 | E4:1 D4:1 C4:2',
    ].join(' | '),
  },
  {
    name: 'We Wish You a Merry Christmas',
    bpm: 168,
    beatsPerBar: 3,
    score: [
      WISH_VERSE,
      'D4:1 | G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 | B4:1 A4:1 G4:1 | D5:1 D4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2',
      WISH_VERSE,
    ].join(' | '),
  },
  {
    name: 'Joy to the World',
    bpm: 120,
    beatsPerBar: 2,
    score: [
      'C5:1 B4:.75 A4:.25 | G4:1.5 F4:.5 | E4:1 D4:1 | C4:1.5 G4:.5 | A4:1.5 A4:.5 | B4:1.5 B4:.5 | C5:1.5 C5:.5',
      'C5:.5 B4:.5 A4:.5 G4:.5 | G4:.75 F4:.25 E4:.5 C5:.5 | C5:.5 B4:.5 A4:.5 G4:.5 | G4:.75 F4:.25 E4:.5 E4:.5',
      'E4:.5 E4:.5 E4:.5 E4:.25 F4:.25 | G4:1.5 F4:.25 E4:.25 | D4:.5 D4:.5 D4:.5 D4:.25 E4:.25 | F4:1.5 E4:.25 D4:.25',
      'C4:.5 C5:1 A4:.5 | G4:.75 F4:.25 E4:.5 F4:.5 | E4:1 D4:1 | C4:2',
    ].join(' | '),
  },
  {
    name: 'Silent Night',
    bpm: 112,
    beatsPerBar: 3,
    score: [
      SILENT_OPEN,
      'D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3',
      SILENT_MIDDLE,
      SILENT_MIDDLE,
      'D5:2 D5:1 | F5:1.5 D5:.5 B4:1 | C5:3 | E5:3 | C5:1 G4:1 E4:1 | G4:1.5 F4:.5 D4:1 | C4:3 | R:3',
    ].join(' | '),
  },
  {
    name: 'Good King Wenceslas',
    bpm: 148,
    beatsPerBar: 4,
    score: [
      WENCESLAS_LINE,
      WENCESLAS_LINE,
      'D5:1 C5:1 B4:1 A4:1 | B4:1 A4:1 G4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2',
      'D4:1 D4:1 E4:1 F#4:1 | G4:1 G4:1 A4:2 | D5:1 C5:1 B4:1 A4:1 | G4:2 C5:2 | G4:4',
    ].join(' | '),
  },
  {
    name: 'Angels We Have Heard on High',
    bpm: 140,
    beatsPerBar: 4,
    score: [ANGELS_VERSE, ANGELS_VERSE, ANGELS_GLORIA, ANGELS_GLORIA, 'F4:4'].join(' | '),
  },
  {
    name: 'The First Noel',
    bpm: 130,
    beatsPerBar: 3,
    score: [
      NOEL_LINE,
      NOEL_LINE,
      'E4:.5 D4:.5 | C4:1.5 D4:.5 E4:.5 F4:.5 | G4:2 C5:.5 B4:.5 | A4:2 A4:1 | G4:3 | C5:1 B4:1 A4:1 | G4:1 A4:1 B4:1 | C5:1 G4:1 F4:1 | E4:2',
    ].join(' | '),
  },
]

export function parseNote(token: string): Note {
  const rest = /^R:(\d*\.?\d+)$/.exec(token)
  if (rest) return { midi: null, beats: Number(rest[1]) }
  const match = /^([A-G])(#|b)?(\d):(\d*\.?\d+)$/.exec(token)
  if (!match) throw new Error(`Bad note: ${token}`)
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0
  const midi = 12 * (Number(match[3]) + 1) + SEMITONE[match[1]] + accidental
  return { midi, beats: Number(match[4]) }
}

export function parseBars(score: string): Note[][] {
  return score
    .split('|')
    .map((bar) => bar.trim())
    .filter((bar) => bar.length > 0)
    .map((bar) => bar.split(/\s+/).map(parseNote))
}

export function parseSong(song: Song): Note[] {
  return song.notes ?? parseBars(song.score).flat()
}

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

export function nextSongIndex(count: number, queue: number[], last: number, random: () => number): number {
  if (queue.length === 0) {
    for (let i = 0; i < count; i++) queue.push(i)
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      const swap = queue[i]
      queue[i] = queue[j]
      queue[j] = swap
    }
    if (count > 1 && queue[queue.length - 1] === last) {
      const swap = queue[0]
      queue[0] = queue[queue.length - 1]
      queue[queue.length - 1] = swap
    }
  }
  return queue.pop()!
}
