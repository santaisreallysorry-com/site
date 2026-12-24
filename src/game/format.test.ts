import { test, expect } from 'vitest'
import { formatNumber, formatTime } from './format'

test('formatNumber', () => {
  expect(formatNumber(0)).toBe('0')
  expect(formatNumber(999)).toBe('999')
  expect(formatNumber(12.7)).toBe('12')
  expect(formatNumber(1000)).toBe('1.0K')
  expect(formatNumber(1200)).toBe('1.2K')
  expect(formatNumber(3400000)).toBe('3.4M')
  expect(formatNumber(5600000000)).toBe('5.6B')
})

test('formatNumber does not round up into the next unit', () => {
  expect(formatNumber(999.9)).toBe('999')
  expect(formatNumber(999999)).toBe('999.9K')
  expect(formatNumber(999999999)).toBe('999.9M')
})

test('formatTime', () => {
  expect(formatTime(0)).toBe('0:00')
  expect(formatTime(5)).toBe('0:05')
  expect(formatTime(75)).toBe('1:15')
  expect(formatTime(75.9)).toBe('1:15')
  expect(formatTime(3599)).toBe('59:59')
  expect(formatTime(3600)).toBe('1:00:00')
  expect(formatTime(3725)).toBe('1:02:05')
})
