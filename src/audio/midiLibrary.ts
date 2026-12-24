import { parseMidi } from './midi'
import { analyseMidi, readFileName, type MidiPart } from './midiMelody'
import type { Song } from './songs'

export const MIDI_FOLDER = 'assets/midis/'
export const MIDI_MANIFEST = 'index.json'

export interface MidiProblem {
  file: string
  error: string
}

export interface MidiEntry {
  file: string
  name: string
  song: Song | null
  parts: MidiPart[]
  error: string | null
}

export interface MidiLibrary {
  songs: Song[]
  entries: MidiEntry[]
  errors: MidiProblem[]
}

export interface InstalledMidiLibrary extends MidiLibrary {
  indexes: number[]
}

export interface MidiResponse {
  ok: boolean
  status: number
  json(): Promise<unknown>
  arrayBuffer(): Promise<ArrayBuffer>
}

export type MidiFetcher = (url: string) => Promise<MidiResponse>

const describe = (error: unknown): string => (error instanceof Error && error.message ? error.message : 'Unknown error')

const browserFetch: MidiFetcher = (url) => fetch(url, { cache: 'no-cache' })

export function midiFolderUrl(page: string, base: string, depth = 0): string {
  const absolute = /^([a-z][a-z0-9+.-]*:)?\//i.test(base)
  return new URL(MIDI_FOLDER, new URL(absolute ? base : '../'.repeat(depth) + base, page)).href
}

export function convertMidi(file: string, data: ArrayBuffer | Uint8Array): MidiEntry {
  const { name } = readFileName(file)
  try {
    const { melody, parts } = analyseMidi(parseMidi(data), file)
    if (!melody) return { file, name, song: null, parts, error: 'No melody part found' }
    const song: Song = {
      name: melody.name,
      bpm: melody.bpm,
      beatsPerBar: melody.beatsPerBar,
      score: '',
      notes: melody.notes,
      startBeat: melody.startBeat,
    }
    return { file, name, song, parts, error: null }
  } catch (error) {
    return { file, name, song: null, parts: [], error: describe(error) }
  }
}

async function readManifest(folder: string, fetcher: MidiFetcher): Promise<string[]> {
  const response = await fetcher(new URL(MIDI_MANIFEST, folder).href)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const listed: unknown = await response.json()
  if (!Array.isArray(listed)) throw new Error('The MIDI list is not a list of file names')
  const files = listed.filter((file): file is string => typeof file === 'string' && /^[^/\\]+\.midi?$/i.test(file))
  return [...new Set(files)]
}

async function readFile(folder: string, file: string, fetcher: MidiFetcher): Promise<MidiEntry> {
  try {
    const response = await fetcher(new URL(encodeURIComponent(file), folder).href)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return convertMidi(file, await response.arrayBuffer())
  } catch (error) {
    return { file, name: readFileName(file).name, song: null, parts: [], error: describe(error) }
  }
}

export async function loadMidiLibrary(folder: string, fetcher: MidiFetcher = browserFetch): Promise<MidiLibrary> {
  const library: MidiLibrary = { songs: [], entries: [], errors: [] }
  try {
    const files = await readManifest(folder, fetcher)
    library.entries = await Promise.all(files.map((file) => readFile(folder, file, fetcher)))
  } catch (error) {
    library.errors.push({ file: MIDI_MANIFEST, error: describe(error) })
  }
  for (const entry of library.entries) {
    if (entry.song) library.songs.push(entry.song)
    if (entry.error) library.errors.push({ file: entry.file, error: entry.error })
  }
  return library
}

let installed: Promise<InstalledMidiLibrary> | null = null

async function install(target: { addSongs(extra: Song[]): number[] }, depth: number): Promise<InstalledMidiLibrary> {
  try {
    const library = await loadMidiLibrary(midiFolderUrl(location.href, import.meta.env.BASE_URL, depth))
    return { ...library, indexes: target.addSongs(library.songs) }
  } catch (error) {
    return { songs: [], entries: [], errors: [{ file: MIDI_MANIFEST, error: describe(error) }], indexes: [] }
  }
}

export function installMidiLibrary(
  target: { addSongs(extra: Song[]): number[] },
  depth = 0,
): Promise<InstalledMidiLibrary> {
  installed ??= install(target, depth)
  return installed
}
