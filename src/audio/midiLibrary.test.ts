import { afterEach, expect, test, vi } from 'vitest'
import { MAX_PART_SETTINGS_SIZE, midiFileNames, readPartSettingsBody } from '../../vite.config'
import { MELODY_CHANNEL, MELODY_TRACK, arrangeCarol, encodeMidi, noteEvents, tuneOf } from './midiFixtures'
import {
  chooseEntryPart,
  convertMidi,
  installMidiLibrary,
  loadMidiLibrary,
  midiFolderUrl,
  readPartSettings,
  savePartSettings,
  tuneToSong,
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
      'parts.json',
      'parts.mid.json',
      'tune.json',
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
  expect(entry.source).toBe('automatic')
  expect(entry.name).toBe('Deck the Halls')
  expect(entry.song).toMatchObject({ name: 'Deck the Halls', bpm: DECK.bpm, beatsPerBar: 4, score: '', startBeat: 0 })
  expect(parseSong(entry.song!)).toBe(entry.song!.notes)
  expect(parseSong(entry.song!)).toEqual(tuneOf(DECK))
  expect(entry.parts.find((part) => part.chosen)).toMatchObject({ track: MELODY_TRACK, channel: MELODY_CHANNEL })
  expect(entry.parts).toHaveLength(4)
  for (const part of entry.parts) {
    expect(Object.keys(part).sort()).toEqual([
      'channel',
      'chosen',
      'high',
      'low',
      'mono',
      'name',
      'notes',
      'program',
      'score',
      'track',
      'tune',
    ])
  }
})

test('a file that cannot be converted is reported, not thrown', () => {
  const drums = encodeMidi({ format: 0, division: 96, tracks: [{ events: noteEvents(9, [{ tick: 0, duration: 9, pitch: 40 }]) }] })
  expect(convertMidi('Drums.mid', drums)).toEqual({
    file: 'Drums.mid',
    name: 'Drums',
    song: null,
    parts: [],
    source: null,
    error: 'No melody part found',
  })
  const html = convertMidi('page.mid', new TextEncoder().encode('<!doctype html>'))
  expect(html).toEqual({ file: 'page.mid', name: 'page', song: null, parts: [], source: null, error: 'Not a MIDI file' })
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

  expect(asked.slice().sort()).toEqual([
    `${FOLDER}Deck%20the%20Halls.mid`,
    `${FOLDER}Silent_Night.t0c4.midi`,
    `${FOLDER}broken.mid`,
    `${FOLDER}gone.mid`,
    `${FOLDER}index.json`,
    `${FOLDER}parts.json`,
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
  expect(await loadMidiLibrary(FOLDER, fetcher)).toEqual({ songs: [], entries: [], errors: [], settings: {} })
  expect(asked).toHaveLength(2)
})

test('odd manifest entries are ignored', async () => {
  const { fetcher, asked } = server({
    'index.json': [7, null, '../secret.mid', 'sub/tune.mid', 'back\\slash.mid', 'readme.txt', '', { name: 'x.mid' }],
  })
  expect(await loadMidiLibrary(FOLDER, fetcher)).toEqual({ songs: [], entries: [], errors: [], settings: {} })
  expect(asked).toHaveLength(2)
})

test('a missing or broken manifest is reported, not thrown', async () => {
  const missing = await loadMidiLibrary(FOLDER, server({}).fetcher)
  expect(missing).toEqual({ songs: [], entries: [], errors: [{ file: 'index.json', error: 'HTTP 404' }], settings: {} })

  const page = await loadMidiLibrary(FOLDER, server({ 'index.json': new TextEncoder().encode('<html>') }).fetcher)
  expect(page.errors).toEqual([{ file: 'index.json', error: 'Unexpected token' }])

  const object = await loadMidiLibrary(FOLDER, server({ 'index.json': { files: ['a.mid'] } }).fetcher)
  expect(object.songs).toEqual([])
  expect(object.errors).toHaveLength(1)
  expect(object.errors[0].file).toBe('index.json')

  const offline = await loadMidiLibrary(FOLDER, async () => {
    throw new TypeError('Failed to fetch')
  })
  expect(offline).toEqual({
    songs: [],
    entries: [],
    errors: [{ file: 'index.json', error: 'Failed to fetch' }],
    settings: {},
  })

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

test('the settings file is read next to the manifest and decides the part', async () => {
  const files = {
    'index.json': ['Deck.mid', 'Deck.t3.mid', 'Silent Night.mid'],
    'Deck.mid': arrangeCarol({ song: DECK }),
    'Deck.t3.mid': arrangeCarol({ song: DECK }),
    'Silent Night.mid': arrangeCarol({ song: SILENT, format: 0 }),
  }
  const settings = {
    'Deck.mid': { track: 2, channel: 2 },
    'Deck.t3.mid': { track: 9, channel: 1 },
    'Silent Night.mid': { track: 0, channel: 3 },
    'Not here.mid': { track: 1, channel: 1 },
  }
  const plain = await loadMidiLibrary(FOLDER, server(files).fetcher)
  const { fetcher, asked } = server({ ...files, 'parts.json': settings })
  const library = await loadMidiLibrary(FOLDER, fetcher)
  const used = (loaded: typeof library) =>
    loaded.entries.map((entry) => {
      const part = entry.parts.find((candidate) => candidate.chosen)!
      return [part.track, part.channel, entry.source]
    })

  expect(asked).toContain(`${FOLDER}parts.json`)
  expect(plain.settings).toEqual({})
  expect(plain.errors).toEqual([])
  expect(used(plain)).toEqual([
    [MELODY_TRACK, MELODY_CHANNEL, 'automatic'],
    [3, 3, 'file name'],
    [0, MELODY_CHANNEL, 'automatic'],
  ])
  expect(library.settings).toEqual(settings)
  expect(library.errors).toEqual([])
  expect(used(library)).toEqual([
    [2, 2, 'settings'],
    [3, 3, 'file name'],
    [0, 3, 'settings'],
  ])
  expect(library.songs).toHaveLength(3)
  expect(library.songs[0].notes).toBe(library.entries[0].parts[0].tune!.notes)
  expect(library.songs[0].notes).not.toEqual(plain.songs[0].notes)
  expect(library.songs[1].notes).toEqual(plain.songs[1].notes)
  expect(library.songs[2].notes).toHaveLength(plain.entries[2].parts[1].tune!.notes.length)
})

test('a missing or unreadable settings file is silent', async () => {
  const files = { 'index.json': ['Deck.mid'], 'Deck.mid': arrangeCarol({ song: DECK }) }
  const expected = await loadMidiLibrary(FOLDER, server(files).fetcher)
  expect(expected.errors).toEqual([])
  for (const parts of [new TextEncoder().encode('<!doctype html>'), [1, 2], 'text', null, 7, { 'Deck.mid': 'second' }]) {
    const library = await loadMidiLibrary(FOLDER, server({ ...files, 'parts.json': parts }).fetcher)
    expect(library).toEqual(expected)
  }
  const flaky: MidiFetcher = async (url) => {
    if (url.endsWith('parts.json')) throw new TypeError('Failed to fetch')
    return server(files).fetcher(url)
  }
  expect(await loadMidiLibrary(FOLDER, flaky)).toEqual(expected)
})

test('only well-formed settings entries are kept', () => {
  expect(
    readPartSettings({
      'a.mid': { track: 0, channel: 1 },
      'b.midi': { track: 12, channel: 16, note: 'kept without the extra' },
      'c.mid': { track: 1.5, channel: 1 },
      'd.mid': { track: -1, channel: 1 },
      'e.mid': { track: 1, channel: 0 },
      'f.mid': { track: 1, channel: 17 },
      'g.mid': { track: '1', channel: 1 },
      'h.mid': [1, 1],
      'i.mid': null,
      'j.txt': { track: 1, channel: 1 },
      'sub/k.mid': { track: 1, channel: 1 },
      __proto__: { track: 1, channel: 1 },
    }),
  ).toEqual({ 'a.mid': { track: 0, channel: 1 }, 'b.midi': { track: 12, channel: 16 } })
  for (const odd of [null, undefined, [], 'x', 3]) expect(readPartSettings(odd)).toEqual({})
})

test('a loaded file can be given another part, and put back, without loading it again', () => {
  const entry = convertMidi('Deck.t3.mid', arrangeCarol({ song: DECK }))
  expect(entry.source).toBe('file name')
  const bass = chooseEntryPart(entry, { track: 2, channel: 2 })
  expect(bass.source).toBe('settings')
  expect(bass.parts.map((part) => part.chosen)).toEqual([true, false, false, false])
  expect(bass.song!.notes).toBe(entry.parts[0].tune!.notes)
  expect(bass.song!.name).toBe('Deck')
  expect(entry.parts.map((part) => part.chosen)).toEqual([false, true, false, false])

  const pad = chooseEntryPart(bass, { track: 4, channel: 5 })
  expect(pad.source).toBe('file name')
  const back = chooseEntryPart(bass, null)
  expect(back).toEqual(entry)

  const broken = convertMidi('bad.mid', Uint8Array.from([1, 2, 3]))
  expect(chooseEntryPart(broken, { track: 0, channel: 1 })).toBe(broken)
  expect(tuneToSong(entry.parts[3].tune!, 'Other name')).toMatchObject({ name: 'Other name', bpm: DECK.bpm, score: '' })
})

test('the settings body is checked before it is written', () => {
  const files = ['Deck.mid', 'Silent Night.t0c4.midi']
  const good = { 'Silent Night.t0c4.midi': { track: 0, channel: 16 }, 'Deck.mid': { track: 5, channel: 4 } }
  expect(readPartSettingsBody(JSON.stringify(good), files)).toEqual({ settings: good })
  expect(Object.keys((readPartSettingsBody(JSON.stringify(good), files) as { settings: object }).settings)).toEqual([
    'Deck.mid',
    'Silent Night.t0c4.midi',
  ])
  expect(readPartSettingsBody('{}', files)).toEqual({ settings: {} })
  expect(readPartSettingsBody('{}', [])).toEqual({ settings: {} })

  const rejected = (body: unknown) => {
    const result = readPartSettingsBody(typeof body === 'string' ? body : JSON.stringify(body), files)
    expect(result).not.toHaveProperty('settings')
    return (result as { error: string }).error
  }
  expect(rejected({ 'Other.mid': { track: 1, channel: 1 } })).toMatch(/Not a file in the MIDI folder: Other\.mid/)
  expect(rejected({ ...good, 'index.json': { track: 1, channel: 1 } })).toMatch(/index\.json/)
  expect(rejected({ '../Deck.mid': { track: 1, channel: 1 } })).toMatch(/Not a file/)
  expect(rejected('{"__proto__":{"track":1,"channel":1}}')).toMatch(/Not a file/)
  expect(rejected({ 'Deck.mid': { track: 1.5, channel: 1 } })).toMatch(/whole track number/)
  expect(rejected({ 'Deck.mid': { track: '1', channel: 1 } })).toMatch(/whole track number/)
  expect(rejected({ 'Deck.mid': { track: -1, channel: 1 } })).toMatch(/whole track number/)
  expect(rejected({ 'Deck.mid': { track: 1e9, channel: 1 } })).toMatch(/whole track number/)
  expect(rejected({ 'Deck.mid': { track: 1 } })).toMatch(/channel from 1 to 16/)
  expect(rejected({ 'Deck.mid': { track: 1, channel: 0 } })).toMatch(/channel from 1 to 16/)
  expect(rejected({ 'Deck.mid': { track: 1, channel: 17 } })).toMatch(/channel from 1 to 16/)
  expect(rejected({ 'Deck.mid': { track: 1, channel: 2.5 } })).toMatch(/channel from 1 to 16/)
  expect(rejected({ 'Deck.mid': { track: 1, channel: null } })).toMatch(/channel from 1 to 16/)
  expect(rejected({ 'Deck.mid': { track: 1, channel: 1, path: '/etc' } })).toMatch(/only have a track and a channel/)
  expect(rejected({ 'Deck.mid': [1, 1] })).toMatch(/needs a track and a channel/)
  expect(rejected({ 'Deck.mid': null })).toMatch(/needs a track and a channel/)
  expect(rejected({ 'Deck.mid': 'track 1' })).toMatch(/needs a track and a channel/)
  expect(rejected([good])).toMatch(/must be an object/)
  expect(rejected('null')).toMatch(/must be an object/)
  expect(rejected('7')).toMatch(/must be an object/)
  expect(rejected('{"Deck.mid":')).toMatch(/not valid JSON/)
  expect(rejected('')).toMatch(/not valid JSON/)

  const padded = `${' '.repeat(MAX_PART_SETTINGS_SIZE)}${JSON.stringify(good)}`
  expect(rejected(padded)).toMatch(/too large/)
  expect(readPartSettingsBody(padded.slice(padded.length - MAX_PART_SETTINGS_SIZE), files)).toEqual({ settings: good })
})

test('saving reports whether the endpoint saved, refused or is not there', async () => {
  const sent: [string, string][] = []
  const settings = { 'Deck.mid': { track: 2, channel: 2 } }
  const poster = (ok: boolean, body: unknown) => async (url: string, text: string) => {
    sent.push([url, text])
    return {
      ok,
      json: async () => {
        if (body instanceof Error) throw body
        return body
      },
    }
  }
  expect(await savePartSettings(FOLDER, settings, poster(true, { saved: true, settings }))).toEqual({ kind: 'saved' })
  expect(sent).toEqual([[`${FOLDER}parts.json`, JSON.stringify(settings)]])

  expect(await savePartSettings(FOLDER, settings, poster(false, { saved: false, error: 'Not a file' }))).toEqual({
    kind: 'rejected',
    error: 'Not a file',
  })
  for (const [ok, body] of [
    [false, new SyntaxError('Unexpected token <')],
    [true, new SyntaxError('Unexpected token <')],
    [true, settings],
    [true, {}],
    [true, []],
    [true, null],
    [false, { saved: true }],
    [false, { saved: false }],
    [true, 'saved'],
  ] as const) {
    expect(await savePartSettings(FOLDER, settings, poster(ok, body))).toEqual({ kind: 'unavailable' })
  }
  const offline = async () => {
    throw new TypeError('Failed to fetch')
  }
  expect(await savePartSettings(FOLDER, settings, offline)).toEqual({ kind: 'unavailable' })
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
  expect(asked.slice().sort()).toEqual([`${folder}Deck.mid`, `${folder}bad.mid`, `${folder}index.json`, `${folder}parts.json`])
  expect(added).toEqual([['Deck']])
  expect(library.indexes).toEqual([8])
  expect(library.songs.map((song) => song.name)).toEqual(['Deck'])
  expect(library.errors).toEqual([{ file: 'bad.mid', error: 'Not a MIDI file' }])
  expect(new Set(caching)).toEqual(new Set(['no-cache']))
})
