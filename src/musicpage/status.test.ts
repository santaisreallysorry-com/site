import { expect, test } from 'vitest'
import { VOICES } from '../audio/music'
import { VOICE_LABELS, isPlaying, statusText } from './status'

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
