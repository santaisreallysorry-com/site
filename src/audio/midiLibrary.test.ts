import { afterEach, expect, test, vi } from 'vitest'
import { midiFileNames } from '../../vite.config'
import { MELODY_CHANNEL, MELODY_TRACK, arrangeCarol, encodeMidi, noteEvents, tuneOf } from './midiFixtures'
import {
  convertMidi,
  installMidiLibrary,
  loadMidiLibrary,
  midiFolderUrl,
  type MidiFetcher,
  type MidiResponse,
} from './midiLibrary'
import { SONGS, parseSong } from './songs'

const FOLDER = 'https://example.test/2026/assets/midis/'
const DECK = SONGS[1]
const SILENT = SONGS[4]

function reply(body: Uint8Array | unknown, status = 200): MidiResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (body instanceof Uint8Array) throw new SyntaxError('Unexpected token')
      return body
    },
    arrayBuffer: async () => {
      if (!(body instanceof Uint8Array)) return new TextEncoder().encode(JSON.stringify(body)).buffer as ArrayBuffer
      return body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer
    },
  }
}

function server(files: Record<string, Uint8Array | unknown>, folder = FOLDER) {
  const asked: string[] = []
  const fetcher: MidiFetcher = async (url) => {
    asked.push(url)
    if (!url.startsWith(folder)) return reply('outside', 404)
    const name = decodeURIComponent(url.slice(folder.length))
    return name in files ? reply(files[name]) : reply('missing', 404)
  }
  return { fetcher, asked }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('the manifest plugin lists only MIDI files, in a steady order', () => {
  expect(
    midiFileNames([
      'b.mid',
      '.gitkeep',
      'A Carol.t5c3.MIDI',
      'notes.txt',
      'song.mid.bak',
      'index.json',
      '.hidden.mid',
      'c.Mid',
      'midi',
      'tune.midi',
      'tune.mp3',
    ]),
  ).toEqual(['A Carol.t5c3.MIDI', 'b.mid', 'c.Mid', 'tune.midi'])
  expect(midiFileNames(['.gitkeep'])).toEqual([])
  expect(midiFileNames([])).toEqual([])
})

test('the folder address follows the page, the base path and the page depth', () => {
  expect(midiFolderUrl('http://127.0.0.1:5199/2026/', '/2026/')).toBe('http://127.0.0.1:5199/2026/assets/midis/')
  expect(midiFolderUrl('http://127.0.0.1:5199/2026/music/', '/2026/', 1)).toBe('http://127.0.0.1:5199/2026/assets/midis/')
  expect(midiFolderUrl('https://site.test/2026/?x=1#top', './')).toBe('https://site.test/2026/assets/midis/')
  expect(midiFolderUrl('https://site.test/2026/index.html', './')).toBe('https://site.test/2026/assets/midis/')
  expect(midiFolderUrl('https://site.test/2026/music/', './', 1)).toBe('https://site.test/2026/assets/midis/')
  expect(midiFolderUrl('https://site.test/a/b/2026/music/index.html', './', 1)).toBe(
    'https://site.test/a/b/2026/assets/midis/',
  )
  expect(midiFolderUrl('https://site.test/2026/music/', '', 1)).toBe('https://site.test/2026/assets/midis/')
  expect(midiFolderUrl('https://site.test/2026/music/', 'https://cdn.test/game/', 1)).toBe(
    'https://cdn.test/game/assets/midis/',
  )
})

test('a MIDI file becomes a song the player can read', () => {
  const entry = convertMidi('Deck_the-Halls.mid', arrangeCarol({ song: DECK, leadBeats: 40 }))
  expect(entry.error).toBeNull()
  expect(entry.name).toBe('Deck the Halls')
  expect(entry.song).toMatchObject({ name: 'Deck the Halls', bpm: DECK.bpm, beatsPerBar: 4, score: '', startBeat: 0 })
  expect(parseSong(entry.song!)).toBe(entry.song!.notes)
  expect(parseSong(entry.song!)).toEqual(tuneOf(DECK))
  expect(entry.parts.find((part) => part.chosen)).toMatchObject({ track: MELODY_TRACK, channel: MELODY_CHANNEL })
  expect(entry.parts).toHaveLength(4)
  for (const part of entry.parts) {
    expect(Object.keys(part).sort()).toEqual(['channel', 'chosen', 'high', 'low', 'name', 'notes', 'score', 'track'])
  }
})

test('a file that cannot be converted is reported, not thrown', () => {
  const drums = encodeMidi({ format: 0, division: 96, tracks: [{ events: noteEvents(9, [{ tick: 0, duration: 9, pitch: 40 }]) }] })
  expect(convertMidi('Drums.mid', drums)).toEqual({
    file: 'Drums.mid',
    name: 'Drums',
    song: null,
    parts: [],
    error: 'No melody part found',
  })
  const html = convertMidi('page.mid', new TextEncoder().encode('<!doctype html>'))
  expect(html).toEqual({ file: 'page.mid', name: 'page', song: null, parts: [], error: 'Not a MIDI file' })
  const cut = arrangeCarol({ song: DECK }).slice(0, 500)
  expect(convertMidi('cut.mid', cut).error).toMatch(/ends unexpectedly/)
  expect(convertMidi('none.mid', undefined as never).song).toBeNull()
})

test('the library loads every listed file and reports the ones that fail', async () => {
  const { fetcher, asked } = server({
    'index.json': ['Deck the Halls.mid', 'broken.mid', 'Silent_Night.t0c4.midi', 'gone.mid', 'Deck the Halls.mid'],
    'Deck the Halls.mid': arrangeCarol({ song: DECK }),
    'broken.mid': Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]),
    'Silent_Night.t0c4.midi': arrangeCarol({ song: SILENT, format: 0 }),
  })
  const library = await loadMidiLibrary(FOLDER, fetcher)

  expect(asked).toEqual([
    `${FOLDER}index.json`,
    `${FOLDER}Deck%20the%20Halls.mid`,
    `${FOLDER}broken.mid`,
    `${FOLDER}Silent_Night.t0c4.midi`,
    `${FOLDER}gone.mid`,
  ])
  expect(library.entries.map((entry) => entry.file)).toEqual([
    'Deck the Halls.mid',
    'broken.mid',
    'Silent_Night.t0c4.midi',
    'gone.mid',
  ])
  expect(library.songs.map((song) => song.name)).toEqual(['Deck the Halls', 'Silent Night'])
  expect(library.songs[0]).toBe(library.entries[0].song)
  expect(parseSong(library.songs[1])).toEqual(tuneOf(SILENT))
  expect(library.songs[1].beatsPerBar).toBe(3)
  expect(library.errors).toEqual([
    { file: 'broken.mid', error: 'Not a MIDI file' },
    { file: 'gone.mid', error: 'HTTP 404' },
  ])
  expect(library.entries[1]).toMatchObject({ song: null, parts: [], error: 'Not a MIDI file' })
  expect(library.entries[2].parts.filter((part) => part.chosen)).toMatchObject([{ track: 0, channel: 4 }])
})

test('an empty folder gives an empty library without errors', async () => {
  const { fetcher, asked } = server({ 'index.json': [] })
  expect(await loadMidiLibrary(FOLDER, fetcher)).toEqual({ songs: [], entries: [], errors: [] })
  expect(asked).toHaveLength(1)
})

test('odd manifest entries are ignored', async () => {
  const { fetcher, asked } = server({
    'index.json': [7, null, '../secret.mid', 'sub/tune.mid', 'back\\slash.mid', 'readme.txt', '', { name: 'x.mid' }],
  })
  expect(await loadMidiLibrary(FOLDER, fetcher)).toEqual({ songs: [], entries: [], errors: [] })
  expect(asked).toHaveLength(1)
})

test('a missing or broken manifest is reported, not thrown', async () => {
  const missing = await loadMidiLibrary(FOLDER, server({}).fetcher)
  expect(missing).toEqual({ songs: [], entries: [], errors: [{ file: 'index.json', error: 'HTTP 404' }] })

  const page = await loadMidiLibrary(FOLDER, server({ 'index.json': new TextEncoder().encode('<html>') }).fetcher)
  expect(page.errors).toEqual([{ file: 'index.json', error: 'Unexpected token' }])

  const object = await loadMidiLibrary(FOLDER, server({ 'index.json': { files: ['a.mid'] } }).fetcher)
  expect(object.songs).toEqual([])
  expect(object.errors).toHaveLength(1)
  expect(object.errors[0].file).toBe('index.json')

  const offline = await loadMidiLibrary(FOLDER, async () => {
    throw new TypeError('Failed to fetch')
  })
  expect(offline).toEqual({ songs: [], entries: [], errors: [{ file: 'index.json', error: 'Failed to fetch' }] })

  const rude = await loadMidiLibrary(FOLDER, () => Promise.reject('nope'))
  expect(rude.errors).toEqual([{ file: 'index.json', error: 'Unknown error' }])
})

test('a file whose download fails does not stop the others', async () => {
  const good = server({ 'index.json': ['a.mid', 'b.mid'], 'b.mid': arrangeCarol({ song: DECK, melodyOnly: true }) })
  const fetcher: MidiFetcher = async (url) => {
    if (url.endsWith('a.mid')) throw new TypeError('Failed to fetch')
    return good.fetcher(url)
  }
  const library = await loadMidiLibrary(FOLDER, fetcher)
  expect(library.songs.map((song) => song.name)).toEqual(['b'])
  expect(library.errors).toEqual([{ file: 'a.mid', error: 'Failed to fetch' }])
})

test('installing adds the songs to the player once and never rejects', async () => {
  const page = 'https://example.test/2026/music/'
  const folder = midiFolderUrl(page, import.meta.env.BASE_URL, 1)
  const { fetcher, asked } = server(
    {
      'index.json': ['Deck.mid', 'bad.mid'],
      'Deck.mid': arrangeCarol({ song: DECK }),
      'bad.mid': Uint8Array.from([0, 1, 2]),
    },
    folder,
  )
  const caching: string[] = []
  vi.stubGlobal('location', { href: page })
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    caching.push(init?.cache ?? '')
    return fetcher(url)
  })
  const added: string[][] = []
  const target = {
    addSongs(extra: { name: string }[]) {
      added.push(extra.map((song) => song.name))
      return extra.map((_, index) => 8 + index)
    },
  }
  const first = installMidiLibrary(target, 1)
  const second = installMidiLibrary(target, 1)
  expect(second).toBe(first)
  const library = await first
  expect(asked).toEqual([`${folder}index.json`, `${folder}Deck.mid`, `${folder}bad.mid`])
  expect(added).toEqual([['Deck']])
  expect(library.indexes).toEqual([8])
  expect(library.songs.map((song) => song.name)).toEqual(['Deck'])
  expect(library.errors).toEqual([{ file: 'bad.mid', error: 'Not a MIDI file' }])
  expect(new Set(caching)).toEqual(new Set(['no-cache']))
})
