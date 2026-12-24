import { expect, test } from 'vitest'
import { checkClaim, decodeWinCode, encodeWinCode, formatScore, parseScore, toWinRecord } from './winCode'

const record = { shifts: 87, wrapped: 9012, seconds: 3130 }

test('code is 15 characters in three groups', () => {
  expect(encodeWinCode(record)).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/)
})

test('code round trips', () => {
  expect(decodeWinCode(encodeWinCode(record))).toEqual(record)
})

test('same record gives the same code and different records differ', () => {
  expect(encodeWinCode(record)).toBe(encodeWinCode({ ...record }))
  expect(encodeWinCode(record)).not.toBe(encodeWinCode({ ...record, seconds: 3131 }))
})

test('decoding forgives case, spacing, dashes and look-alike letters', () => {
  const code = encodeWinCode(record)
  expect(decodeWinCode(code.toLowerCase().replace(/-/g, ' '))).toEqual(record)
  expect(decodeWinCode(`  ${code.replace(/-/g, '')}  `)).toEqual(record)
  expect(decodeWinCode(code.replace(/0/g, 'O').replace(/1/g, 'l'))).toEqual(record)
})

test('changing any single character breaks the code', () => {
  const code = encodeWinCode(record)
  for (let i = 0; i < code.length; i++) {
    if (code[i] === '-') continue
    const swapped = code[i] === 'A' ? 'B' : 'A'
    expect(decodeWinCode(code.slice(0, i) + swapped + code.slice(i + 1))).toBeNull()
  }
})

test('rubbish is rejected', () => {
  expect(decodeWinCode('')).toBeNull()
  expect(decodeWinCode('HELLO')).toBeNull()
  expect(decodeWinCode('AAAAA-AAAAA-AAAAA')).toBeNull()
  expect(decodeWinCode('!!!!!-?????-#####')).toBeNull()
})

test('records are clamped to whole numbers in range', () => {
  const big = toWinRecord({ shifts: 1e9, wrapped: 1e9, cheerEarned: 5, playSeconds: 1e9 })
  expect(decodeWinCode(encodeWinCode(big))).toEqual(big)
  expect(toWinRecord({ shifts: 3, wrapped: 40.7, cheerEarned: 0, playSeconds: 59.6 })).toEqual({
    shifts: 3,
    wrapped: 40,
    seconds: 60,
  })
  expect(toWinRecord({ shifts: -1, wrapped: NaN, cheerEarned: 0, playSeconds: -5 })).toEqual({
    shifts: 0,
    wrapped: 0,
    seconds: 0,
  })
})

test('score is the wrapping time', () => {
  expect(formatScore(record)).toBe('52:10')
  expect(formatScore({ ...record, seconds: 3725 })).toBe('1:02:05')
})

test('parseScore reads times and plain seconds', () => {
  expect(parseScore('52:10')).toBe(3130)
  expect(parseScore(' 1:02:05 ')).toBe(3725)
  expect(parseScore('3130')).toBe(3130)
  expect(parseScore('')).toBeNull()
  expect(parseScore('fast')).toBeNull()
  expect(parseScore('5:99')).toBeNull()
})

test('a matching score and code is legit', () => {
  const result = checkClaim('52:10', encodeWinCode(record))
  expect(result.status).toBe('legit')
  expect(result.record).toEqual(record)
  expect(result.warnings).toEqual([])
})

test('a real code with the wrong score is a mismatch', () => {
  const result = checkClaim('40:00', encodeWinCode(record))
  expect(result.status).toBe('mismatch')
  expect(result.record).toEqual(record)
})

test('a made-up code is invalid', () => {
  expect(checkClaim('52:10', 'ABCDE-FGHJK-MNPQR').status).toBe('invalid')
  expect(checkClaim('', encodeWinCode(record)).status).toBe('mismatch')
})

test('implausibly fast runs are flagged', () => {
  const quick = { shifts: 3, wrapped: 20, seconds: 45 }
  const result = checkClaim('0:45', encodeWinCode(quick))
  expect(result.status).toBe('legit')
  expect(result.warnings.length).toBeGreaterThan(0)
})
