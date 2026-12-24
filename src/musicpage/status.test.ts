import { expect, test } from 'vitest'
import { VOICES } from '../audio/music'
import {
  VOICE_LABELS,
  isPlaying,
  partDetails,
  partRange,
  partSuffix,
  partTitle,
  pitchName,
  programLabel,
  settingsJson,
  sourceText,
  statusText,
} from './status'

test('every voice has its own label', () => {
  const labels = VOICES.map((voice) => VOICE_LABELS[voice])
  expect(labels.every((label) => label.length > 0)).toBe(true)
  expect(new Set(labels).size).toBe(VOICES.length)
})

test('the status names the song and voice, or says nothing is playing', () => {
  expect(statusText(null)).toBe('Nothing playing')
  expect(statusText({ index: 4, name: 'Silent Night', voice: 'flute' })).toBe('Silent Night · Flute')
})

test('only the playing song and voice are marked as playing', () => {
  const playing = { index: 2, name: 'We Wish You a Merry Christmas', voice: 'chip' as const }
  expect(isPlaying(playing, 2)).toBe(true)
  expect(isPlaying(playing, 2, 'chip')).toBe(true)
  expect(isPlaying(playing, 2, 'bells')).toBe(false)
  expect(isPlaying(playing, 3)).toBe(false)
  expect(isPlaying(playing, 3, 'chip')).toBe(false)
  expect(isPlaying(null, 2)).toBe(false)
  expect(isPlaying(null, 2, 'chip')).toBe(false)
})

test('pitches, ranges and file-name suffixes are shown the way the owner types them', () => {
  expect(pitchName(60)).toBe('C4')
  expect(pitchName(69)).toBe('A4')
  expect(pitchName(61)).toBe('C#4')
  expect(pitchName(0)).toBe('C-1')
  expect(pitchName(127)).toBe('G9')
  expect(partRange({ low: 55, high: 76 })).toBe('G3–E5')
  expect(partRange({ low: 64, high: 64 })).toBe('E4')
  expect(partSuffix({ track: 5, channel: 3 })).toBe('.t5c3')
  expect(partSuffix({ track: 0, channel: 10 })).toBe('.t0c10')
  expect(partTitle({ track: 5, channel: 3 })).toBe('Track 5 · channel 3')
})

test('program numbers are shown the General MIDI way, starting at 1, with their family', () => {
  expect(programLabel(0)).toBe('Program 1 (Piano)')
  expect(programLabel(33)).toBe('Program 34 (Bass)')
  expect(programLabel(73)).toBe('Program 74 (Pipe)')
  expect(programLabel(89)).toBe('Program 90 (Synth pad)')
  expect(programLabel(127)).toBe('Program 128 (Sound effects)')
  expect(programLabel(null)).toBe('No program')
})

test('a part is summed up in a few short facts', () => {
  expect(partDetails({ program: 73, notes: 68, low: 59, high: 72, mono: true })).toEqual([
    'Program 74 (Pipe)',
    '68 notes',
    'B3–C5',
    'One note at a time',
  ])
  expect(partDetails({ program: null, notes: 1, low: 60, high: 60, mono: false })).toEqual([
    'No program',
    '1 note',
    'C4',
    'Several notes at once',
  ])
})

test('the reason for a choice and the settings text read plainly', () => {
  expect(sourceText('settings')).toBe('chosen in parts.json')
  expect(sourceText('file name')).toBe('set by the file name')
  expect(sourceText('automatic')).toBe('picked automatically')
  expect(sourceText(null)).toBe('no part can be used')
  expect(settingsJson({})).toBe('{}\n')
  const text = settingsJson({ 'b.mid': { track: 2, channel: 3 }, 'A carol.mid': { track: 0, channel: 16 } })
  expect(JSON.parse(text)).toEqual({ 'A carol.mid': { track: 0, channel: 16 }, 'b.mid': { track: 2, channel: 3 } })
  expect(text.indexOf('A carol.mid')).toBeLessThan(text.indexOf('b.mid'))
  expect(text.endsWith('}\n')).toBe(true)
})
