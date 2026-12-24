import { expect, test } from 'vitest'
import { VOICES } from '../audio/music'
import { VOICE_LABELS, fileForPart, isPlaying, partRange, partSuffix, pitchName, statusText } from './status'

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
  expect(fileForPart('Some_Carol.mid', { track: 2, channel: 3 })).toBe('Some_Carol.t2c3.mid')
  expect(fileForPart('Some Carol.t5.MIDI', { track: 0, channel: 4 })).toBe('Some Carol.t0c4.MIDI')
  expect(fileForPart('Some Carol.t5c1.mid', { track: 5, channel: 2 })).toBe('Some Carol.t5c2.mid')
})
