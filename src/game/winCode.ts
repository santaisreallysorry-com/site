import { formatTime } from './format'
import type { SaveData, WinRecord } from './types'

export const SCORE_PHONE_DISPLAY = '(202) 525-6786'
export const SCORE_PHONE_LINK = '+12025256786'

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const SECRET = 'tinsel-rush/holly-berry-7f3a91c2'
const CODE_LENGTH = 15

const SHIFT_BITS = 12n
const SECOND_BITS = 18n
const WRAPPED_BITS = 20n
const PAYLOAD_BITS = SHIFT_BITS + SECOND_BITS + WRAPPED_BITS
const MAC_BITS = 25n

const MAX_SHIFTS = Number((1n << SHIFT_BITS) - 1n)
const MAX_SECONDS = Number((1n << SECOND_BITS) - 1n)
const MAX_WRAPPED = Number((1n << WRAPPED_BITS) - 1n)

const FAST_SECONDS = 1200
const FEW_SHIFTS = 35
const LONG_AVERAGE_SHIFT = 120

export type ClaimStatus = 'legit' | 'mismatch' | 'invalid'

export interface ClaimResult {
  status: ClaimStatus
  record: WinRecord | null
  warnings: string[]
}

function whole(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(max, Math.max(0, Math.floor(value)))
}

export function toWinRecord(stats: SaveData['stats']): WinRecord {
  return {
    shifts: whole(stats.shifts, MAX_SHIFTS),
    wrapped: whole(stats.wrapped, MAX_WRAPPED),
    seconds: whole(Math.round(stats.playSeconds), MAX_SECONDS),
  }
}

function hash32(text: string, seed: number): number {
  let h = (0x811c9dc5 ^ seed) >>> 0
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35) >>> 0
  h ^= h >>> 16
  return h >>> 0
}

function hashBits(text: string, bits: bigint): bigint {
  const high = BigInt(hash32(text, 0x9e3779b9))
  const low = BigInt(hash32(`${text}#`, 0x7f4a7c15))
  return ((high << 32n) | low) & ((1n << bits) - 1n)
}

function pack(record: WinRecord): bigint {
  return (
    (BigInt(record.shifts) << (SECOND_BITS + WRAPPED_BITS)) |
    (BigInt(record.seconds) << WRAPPED_BITS) |
    BigInt(record.wrapped)
  )
}

function unpack(payload: bigint): WinRecord {
  return {
    shifts: Number(payload >> (SECOND_BITS + WRAPPED_BITS)),
    seconds: Number((payload >> WRAPPED_BITS) & ((1n << SECOND_BITS) - 1n)),
    wrapped: Number(payload & ((1n << WRAPPED_BITS) - 1n)),
  }
}

function macOf(payload: bigint): bigint {
  return hashBits(`${SECRET}|${payload.toString(36)}`, MAC_BITS)
}

function maskOf(mac: bigint): bigint {
  return hashBits(`${SECRET}|mask|${mac.toString(36)}`, PAYLOAD_BITS)
}

export function encodeWinCode(record: WinRecord): string {
  const clean: WinRecord = {
    shifts: whole(record.shifts, MAX_SHIFTS),
    wrapped: whole(record.wrapped, MAX_WRAPPED),
    seconds: whole(record.seconds, MAX_SECONDS),
  }
  const payload = pack(clean)
  const mac = macOf(payload)
  let value = (mac << PAYLOAD_BITS) | (payload ^ maskOf(mac))
  let text = ''
  for (let i = 0; i < CODE_LENGTH; i++) {
    text = ALPHABET[Number(value & 31n)] + text
    value >>= 5n
  }
  return `${text.slice(0, 5)}-${text.slice(5, 10)}-${text.slice(10)}`
}

function normalise(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V')
}

export function decodeWinCode(input: string): WinRecord | null {
  const text = normalise(input)
  if (text.length !== CODE_LENGTH) return null
  let value = 0n
  for (const char of text) {
    const digit = ALPHABET.indexOf(char)
    if (digit < 0) return null
    value = (value << 5n) | BigInt(digit)
  }
  const mac = value >> PAYLOAD_BITS
  const payload = (value & ((1n << PAYLOAD_BITS) - 1n)) ^ maskOf(mac)
  if (macOf(payload) !== mac) return null
  return unpack(payload)
}

export function scoreOf(record: WinRecord): number {
  return record.seconds
}

export function formatScore(record: WinRecord): string {
  return formatTime(scoreOf(record))
}

export function parseScore(input: string): number | null {
  const text = input.trim()
  if (!/^\d+(:\d{1,2}){0,2}$/.test(text)) return null
  const parts = text.split(':').map(Number)
  if (parts.length === 1) return parts[0]
  if (parts.slice(1).some((part) => part > 59)) return null
  return parts.reduce((total, part) => total * 60 + part, 0)
}

function warningsFor(record: WinRecord): string[] {
  const warnings: string[] = []
  if (record.seconds < FAST_SECONDS) {
    warnings.push(
      `Finished in ${formatTime(record.seconds)}. The auto-play bot needs about 25 minutes at 10 taps a second.`,
    )
  }
  if (record.shifts < FEW_SHIFTS) {
    warnings.push(`Only ${record.shifts} shifts. The bot needs about 53 at its fastest.`)
  }
  if (record.shifts > 0 && record.seconds / record.shifts > LONG_AVERAGE_SHIFT) {
    warnings.push('Shifts average over two minutes each, longer than the game normally allows.')
  }
  return warnings
}

export function checkClaim(scoreText: string, codeText: string): ClaimResult {
  const record = decodeWinCode(codeText)
  if (!record) return { status: 'invalid', record: null, warnings: [] }
  const score = parseScore(scoreText)
  if (score === null || score !== scoreOf(record)) return { status: 'mismatch', record, warnings: warningsFor(record) }
  return { status: 'legit', record, warnings: warningsFor(record) }
}

export function scoreMessage(record: WinRecord): string {
  return `Wrapping Rush score ${formatScore(record)} code ${encodeWinCode(record)}`
}

export function scoreSmsLink(record: WinRecord): string {
  return `sms:${SCORE_PHONE_LINK}?&body=${encodeURIComponent(scoreMessage(record))}`
}
