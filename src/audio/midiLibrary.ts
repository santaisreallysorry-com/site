import { parseMidi } from './midi'
import {
  convertParts,
  readFileName,
  selectPart,
  type ChoiceSource,
  type Melody,
  type MidiPart,
  type PartChoice,
} from './midiMelody'
import type { Song } from './songs'

export const MIDI_FOLDER = 'assets/midis/'
export const MIDI_MANIFEST = 'index.json'
export const MIDI_PARTS = 'parts.json'

export type PartSettings = Record<string, PartChoice>

const MIDI_FILE = /^[^/\\]+\.midi?$/i

export interface MidiProblem {
  file: string
  error: string
}

export interface MidiEntry {
  file: string
  name: string
  song: Song | null
  parts: MidiPart[]
  source: ChoiceSource | null
  error: string | null
}

export interface MidiLibrary {
  songs: Song[]
  entries: MidiEntry[]
  errors: MidiProblem[]
  settings: PartSettings
}

export type SaveResult = { kind: 'saved' } | { kind: 'rejected'; error: string } | { kind: 'unavailable' }

export type SettingsPoster = (url: string, body: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>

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

const browserPost: SettingsPoster = (url, body) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function midiFolderUrl(page: string, base: string, depth = 0): string {
  const absolute = /^([a-z][a-z0-9+.-]*:)?\//i.test(base)
  return new URL(MIDI_FOLDER, new URL(absolute ? base : '../'.repeat(depth) + base, page)).href
}

export function tuneToSong(tune: Melody, name = tune.name): Song {
  return { name, bpm: tune.bpm, beatsPerBar: tune.beatsPerBar, score: '', notes: tune.notes, startBeat: tune.startBeat }
}

export function readPartSettings(value: unknown): PartSettings {
  const settings: PartSettings = {}
  if (!isRecord(value)) return settings
  for (const [file, choice] of Object.entries(value)) {
    if (!MIDI_FILE.test(file) || !isRecord(choice)) continue
    const { track, channel } = choice
    if (typeof track !== 'number' || !Number.isInteger(track) || track < 0) continue
    if (typeof channel !== 'number' || !Number.isInteger(channel) || channel < 1 || channel > 16) continue
    settings[file] = { track, channel }
  }
  return settings
}

export function chooseEntryPart(entry: MidiEntry, setting?: PartChoice | null): MidiEntry {
  if (entry.parts.length === 0) return entry
  const { melody, parts, source } = selectPart(entry.parts, entry.file, setting)
  return {
    file: entry.file,
    name: entry.name,
    song: melody ? tuneToSong(melody) : null,
    parts,
    source,
    error: melody ? null : 'No melody part found',
  }
}

export function convertMidi(file: string, data: ArrayBuffer | Uint8Array, setting?: PartChoice | null): MidiEntry {
  const { name } = readFileName(file)
  try {
    const parts = convertParts(parseMidi(data), file)
    const blank: MidiEntry = { file, name, song: null, parts, source: null, error: 'No melody part found' }
    return chooseEntryPart(blank, setting)
  } catch (error) {
    return { file, name, song: null, parts: [], source: null, error: describe(error) }
  }
}

async function readManifest(folder: string, fetcher: MidiFetcher): Promise<string[]> {
  const response = await fetcher(new URL(MIDI_MANIFEST, folder).href)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const listed: unknown = await response.json()
  if (!Array.isArray(listed)) throw new Error('The MIDI list is not a list of file names')
  const files = listed.filter((file): file is string => typeof file === 'string' && MIDI_FILE.test(file))
  return [...new Set(files)]
}

export async function loadPartSettings(folder: string, fetcher: MidiFetcher = browserFetch): Promise<PartSettings> {
  try {
    const response = await fetcher(new URL(MIDI_PARTS, folder).href)
    return response.ok ? readPartSettings(await response.json()) : {}
  } catch {
    return {}
  }
}

async function readFile(
  folder: string,
  file: string,
  fetcher: MidiFetcher,
  setting: PartChoice | undefined,
): Promise<MidiEntry> {
  try {
    const response = await fetcher(new URL(encodeURIComponent(file), folder).href)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return convertMidi(file, await response.arrayBuffer(), setting)
  } catch (error) {
    return { file, name: readFileName(file).name, song: null, parts: [], source: null, error: describe(error) }
  }
}

export async function loadMidiLibrary(folder: string, fetcher: MidiFetcher = browserFetch): Promise<MidiLibrary> {
  const library: MidiLibrary = { songs: [], entries: [], errors: [], settings: {} }
  const settings = loadPartSettings(folder, fetcher)
  try {
    const files = await readManifest(folder, fetcher)
    library.settings = await settings
    library.entries = await Promise.all(
      files.map((file) => readFile(folder, file, fetcher, Object.hasOwn(library.settings, file) ? library.settings[file] : undefined)),
    )
  } catch (error) {
    library.errors.push({ file: MIDI_MANIFEST, error: describe(error) })
  }
  for (const entry of library.entries) {
    if (entry.song) library.songs.push(entry.song)
    if (entry.error) library.errors.push({ file: entry.file, error: entry.error })
  }
  return library
}

export async function savePartSettings(
  folder: string,
  settings: PartSettings,
  post: SettingsPoster = browserPost,
): Promise<SaveResult> {
  try {
    const response = await post(new URL(MIDI_PARTS, folder).href, JSON.stringify(settings))
    const reply = await response.json()
    if (!isRecord(reply)) return { kind: 'unavailable' }
    if (response.ok && reply.saved === true) return { kind: 'saved' }
    if (reply.saved === false && typeof reply.error === 'string') return { kind: 'rejected', error: reply.error }
    return { kind: 'unavailable' }
  } catch {
    return { kind: 'unavailable' }
  }
}

let installed: Promise<InstalledMidiLibrary> | null = null

async function install(target: { addSongs(extra: Song[]): number[] }, depth: number): Promise<InstalledMidiLibrary> {
  try {
    const library = await loadMidiLibrary(midiFolderUrl(location.href, import.meta.env.BASE_URL, depth))
    return { ...library, indexes: target.addSongs(library.songs) }
  } catch (error) {
    return { songs: [], entries: [], errors: [{ file: MIDI_MANIFEST, error: describe(error) }], settings: {}, indexes: [] }
  }
}

export function installMidiLibrary(
  target: { addSongs(extra: Song[]): number[] },
  depth = 0,
): Promise<InstalledMidiLibrary> {
  installed ??= install(target, depth)
  return installed
}
