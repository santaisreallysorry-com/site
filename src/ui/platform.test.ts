import { describe, expect, test } from 'vitest'
import { isAppleTouchDevice, isStandalone, shouldShowHomeScreenTip, type PlatformFacts } from './platform'

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1'
const IPHONE_IN_APP =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const IPAD_SAFARI =
  'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const DESKTOP_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const MAC_CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

const facts = (userAgent: string, overrides: Partial<PlatformFacts> = {}): PlatformFacts => ({
  userAgent,
  maxTouchPoints: 0,
  navigatorStandalone: false,
  displayStandalone: false,
  ...overrides,
})

describe('shouldShowHomeScreenTip', () => {
  test('shows in Safari on an iPhone', () => {
    expect(shouldShowHomeScreenTip(facts(IPHONE_SAFARI, { maxTouchPoints: 5 }))).toBe(true)
  })

  test('hides on an iPhone launched from the Home Screen', () => {
    expect(shouldShowHomeScreenTip(facts(IPHONE_SAFARI, { maxTouchPoints: 5, navigatorStandalone: true }))).toBe(false)
    expect(shouldShowHomeScreenTip(facts(IPHONE_SAFARI, { maxTouchPoints: 5, displayStandalone: true }))).toBe(false)
  })

  test('shows in Safari on an iPad', () => {
    expect(shouldShowHomeScreenTip(facts(IPAD_SAFARI, { maxTouchPoints: 5 }))).toBe(true)
  })

  test('shows on iPadOS reporting as Macintosh with touch', () => {
    expect(shouldShowHomeScreenTip(facts(MAC_SAFARI, { maxTouchPoints: 5 }))).toBe(true)
  })

  test('hides on iPadOS reporting as Macintosh once standalone', () => {
    expect(shouldShowHomeScreenTip(facts(MAC_SAFARI, { maxTouchPoints: 5, navigatorStandalone: true }))).toBe(false)
  })

  test('hides in Safari on a Mac without touch', () => {
    expect(shouldShowHomeScreenTip(facts(MAC_SAFARI))).toBe(false)
  })

  test('hides in other browsers on an iPhone', () => {
    expect(shouldShowHomeScreenTip(facts(IPHONE_CHROME, { maxTouchPoints: 5 }))).toBe(false)
    expect(shouldShowHomeScreenTip(facts(IPHONE_IN_APP, { maxTouchPoints: 5 }))).toBe(false)
  })

  test('never shows in Chrome on Android', () => {
    expect(shouldShowHomeScreenTip(facts(ANDROID_CHROME, { maxTouchPoints: 5 }))).toBe(false)
    expect(shouldShowHomeScreenTip(facts(ANDROID_CHROME, { maxTouchPoints: 5, displayStandalone: true }))).toBe(false)
  })

  test('never shows in Chrome on a desktop', () => {
    expect(shouldShowHomeScreenTip(facts(DESKTOP_CHROME))).toBe(false)
    expect(shouldShowHomeScreenTip(facts(DESKTOP_CHROME, { maxTouchPoints: 10 }))).toBe(false)
    expect(shouldShowHomeScreenTip(facts(MAC_CHROME))).toBe(false)
    expect(shouldShowHomeScreenTip(facts(MAC_CHROME, { maxTouchPoints: 5 }))).toBe(false)
  })
})

describe('isAppleTouchDevice', () => {
  test('tells an iPad that reports as a Mac from a real Mac by touch points', () => {
    expect(isAppleTouchDevice(MAC_SAFARI, 5)).toBe(true)
    expect(isAppleTouchDevice(MAC_SAFARI, 0)).toBe(false)
    expect(isAppleTouchDevice(ANDROID_CHROME, 5)).toBe(false)
  })
})

describe('isStandalone', () => {
  test('is true when either flag is set', () => {
    expect(isStandalone({ navigatorStandalone: false, displayStandalone: false })).toBe(false)
    expect(isStandalone({ navigatorStandalone: true, displayStandalone: false })).toBe(true)
    expect(isStandalone({ navigatorStandalone: false, displayStandalone: true })).toBe(true)
  })
})
