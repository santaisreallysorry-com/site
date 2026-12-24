import { useEffect, useRef, useState } from 'react'
import {
  chooseEntryPart,
  loadMidiLibrary,
  loadPartSettings,
  midiFolderUrl,
  savePartSettings,
  tuneToSong,
  type MidiEntry,
  type MidiLibrary,
  type PartSettings,
  type SaveResult,
} from '../audio/midiLibrary'
import type { MidiPart, PartChoice } from '../audio/midiMelody'
import { VOICES, music, type Playing, type Voice } from '../audio/music'
import { sfx } from '../audio/sfx'
import { SONGS } from '../audio/songs'
import {
  VOICE_LABELS,
  isPlaying,
  partDetails,
  partSuffix,
  partTitle,
  settingsJson,
  sourceText,
  statusText,
} from './status'

const PAGE_DEPTH = 1
const SETTINGS_PATH = 'public/assets/midis/parts.json'

type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving'; file: string }
  | { kind: 'saved'; file: string }
  | { kind: 'manual'; file: string }
  | { kind: 'error'; file: string; error: string }

const songKey = (entry: MidiEntry, part: MidiPart, audition: boolean) =>
  `${audition ? 'part' : 'song'}|${entry.file}|${partSuffix(part)}`

function ManualSettings({ settings }: { settings: PartSettings }) {
  const [copied, setCopied] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const json = settingsJson(settings)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json)
      setCopied(true)
    } catch {
      box.current?.select()
      setCopied(false)
    }
  }

  return (
    <div className="jukebox-manual" data-testid="jukebox-manual">
      <p>
        This site cannot save the choice itself. Save this text as <code>{SETTINGS_PATH}</code> to keep it.
      </p>
      <textarea
        ref={box}
        readOnly
        aria-label="Part settings"
        rows={Math.min(12, json.split('\n').length)}
        value={json}
        onFocus={(event) => event.currentTarget.select()}
      />
      <div className="jukebox-manual-row">
        <button type="button" className="jukebox-small" onClick={() => void copy()}>
          Copy
        </button>
        <span role="status">{copied ? 'Copied' : ''}</span>
      </div>
    </div>
  )
}

export default function MusicPage() {
  const [playing, setPlaying] = useState<Playing | null>(() => music.playing())
  const [silent, setSilent] = useState(false)
  const [library, setLibrary] = useState<MidiLibrary | null>(null)
  const [voice, setVoice] = useState<Voice>('bells')
  const [save, setSave] = useState<SaveState>({ kind: 'idle' })
  const [folder] = useState(() => midiFolderUrl(location.href, import.meta.env.BASE_URL, PAGE_DEPTH))
  const latest = useRef<MidiLibrary | null>(null)
  const registered = useRef(new Map<string, number>())
  const saves = useRef<Promise<unknown>>(Promise.resolve())
  const canSave = useRef(true)
  const turns = useRef(0)

  useEffect(() => music.subscribe(() => setPlaying(music.playing())), [])

  useEffect(() => {
    let live = true
    void loadMidiLibrary(folder).then((loaded) => {
      if (!live) return
      latest.current = loaded
      setLibrary(loaded)
    })
    return () => {
      live = false
    }
  }, [folder])

  const play = (index: number, picked: Voice) => {
    sfx.unlock()
    music.play(index, picked)
    setVoice(picked)
    setSilent(music.playing() === null)
  }

  const indexOf = (entry: MidiEntry, part: MidiPart, audition: boolean) =>
    registered.current.get(songKey(entry, part, audition)) ?? -1

  const playPart = (entry: MidiEntry, part: MidiPart, audition: boolean, picked: Voice) => {
    if (!part.tune) return
    const key = songKey(entry, part, audition)
    let index = registered.current.get(key)
    if (index === undefined) {
      const name = audition ? `${entry.name} (${partTitle(part).toLowerCase()})` : entry.name
      index = music.addSongs([tuneToSong(part.tune, name)])[0]
      registered.current.set(key, index)
    }
    play(index, picked)
  }

  const pickVoice = (picked: Voice) => {
    setVoice(picked)
    const now = music.playing()
    if (!now || now.voice === picked) return
    for (const [key, index] of registered.current) {
      if (index === now.index && key.startsWith('part|')) music.play(index, picked)
    }
  }

  const applySettings = (wanted: PartSettings, file: string, choice: PartChoice | null): PartSettings => {
    const current = latest.current
    const settings: PartSettings = {}
    if (!current) return settings
    for (const entry of current.entries) {
      const kept = entry.file === file ? choice : Object.hasOwn(wanted, entry.file) ? wanted[entry.file] : null
      if (kept) settings[entry.file] = kept
    }
    const next: MidiLibrary = {
      ...current,
      settings,
      entries: current.entries.map((entry) => chooseEntryPart(entry, settings[entry.file] ?? null)),
    }
    latest.current = next
    setLibrary(next)
    return settings
  }

  const choose = (file: string, choice: PartChoice | null) => {
    if (!latest.current) return
    applySettings(latest.current.settings, file, choice)
    if (!canSave.current) {
      setSave({ kind: 'manual', file })
      return
    }
    const turn = (turns.current += 1)
    setSave({ kind: 'saving', file })
    saves.current = saves.current.then(async () => {
      let result: SaveResult = { kind: 'unavailable' }
      if (canSave.current) {
        result = await savePartSettings(folder, applySettings(await loadPartSettings(folder), file, choice))
      } else if (latest.current) {
        applySettings(latest.current.settings, file, choice)
      }
      if (result.kind === 'unavailable') canSave.current = false
      if (turn !== turns.current) return
      if (result.kind === 'saved') setSave({ kind: 'saved', file })
      else if (result.kind === 'rejected') setSave({ kind: 'error', file, error: result.error })
      else setSave({ kind: 'manual', file })
    })
  }

  const voices = (name: string, pressed: (voice: Voice) => boolean, onPick: (voice: Voice) => void) => (
    <div className="jukebox-voices">
      {VOICES.map((option) => (
        <button
          key={option}
          type="button"
          className="jukebox-voice"
          aria-label={`${name}, ${VOICE_LABELS[option]}`}
          aria-pressed={pressed(option)}
          onClick={() => onPick(option)}
        >
          {VOICE_LABELS[option]}
        </button>
      ))}
    </div>
  )

  const partRow = (entry: MidiEntry, part: MidiPart) => {
    const index = indexOf(entry, part, true)
    const sounding = isPlaying(playing, index)
    const label = partTitle(part).toLowerCase()
    return (
      <li
        key={partSuffix(part)}
        className="jukebox-part"
        data-part={partSuffix(part)}
        data-chosen={part.chosen}
        data-available={part.tune !== null}
        data-playing={sounding}
      >
        <div className="jukebox-part-head">
          <span className="jukebox-part-title">{partTitle(part)}</span>
          {part.chosen && <span className="jukebox-part-badge">In use</span>}
        </div>
        {part.name && <p className="jukebox-part-name">{part.name}</p>}
        <ul className="jukebox-part-details">
          {partDetails(part).map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
        {part.tune ? (
          <div className="jukebox-part-actions">
            <button
              type="button"
              className="jukebox-small jukebox-part-play"
              aria-label={`${sounding ? 'Stop' : 'Play'} ${entry.name}, ${label}`}
              aria-pressed={sounding}
              onClick={() => (sounding ? music.stop() : playPart(entry, part, true, voice))}
            >
              {sounding ? '■ Stop' : '▶ Play'}
            </button>
            {!part.chosen && (
              <button
                type="button"
                className="jukebox-small jukebox-part-use"
                aria-label={`Use ${label} for ${entry.name}`}
                onClick={() => choose(entry.file, { track: part.track, channel: part.channel })}
              >
                Use this part
              </button>
            )}
          </div>
        ) : (
          <p className="jukebox-part-off">Unavailable: too few notes to make a tune.</p>
        )}
      </li>
    )
  }

  const partsPanel = (entry: MidiEntry, settings: PartSettings) => {
    if (entry.parts.length === 0) return null
    const chosen = entry.parts.find((part) => part.chosen)
    const pinned = Object.hasOwn(settings, entry.file)
    const state = save.kind === 'manual' || (save.kind !== 'idle' && save.file === entry.file) ? save.kind : 'idle'
    return (
      <details className="jukebox-parts">
        <summary>
          <span>
            Parts ({entry.parts.length})
            {chosen && `: ${partTitle(chosen).toLowerCase()}, ${sourceText(entry.source)}`}
          </span>
        </summary>
        <div className="jukebox-parts-voice">
          <span className="jukebox-label">Play parts as</span>
          {voices(`Play ${entry.name} parts as`, (option) => option === voice, pickVoice)}
        </div>
        <ul className="jukebox-part-list">{entry.parts.map((part) => partRow(entry, part))}</ul>
        <div className="jukebox-parts-foot" data-testid="jukebox-save" data-state={state}>
          {pinned && (
            <button
              type="button"
              className="jukebox-small"
              aria-label={`Back to automatic for ${entry.name}`}
              onClick={() => choose(entry.file, null)}
            >
              Back to automatic
            </button>
          )}
          {state === 'saving' && <p role="status">Saving…</p>}
          {state === 'saved' && (
            <p role="status">
              {Object.keys(settings).length > 0 ? 'Saved to ' : 'Saved. No choices are left, so this file was removed: '}
              <code>{SETTINGS_PATH}</code>
            </p>
          )}
          {save.kind === 'error' && state === 'error' && (
            <p className="jukebox-error" role="alert">
              Not saved: {save.error}. Reload the page and try again.
            </p>
          )}
          {state === 'manual' && <ManualSettings settings={settings} />}
        </div>
      </details>
    )
  }

  const folderProblems = library?.errors.filter((problem) => !library.entries.some((entry) => entry.file === problem.file))

  return (
    <main className="jukebox">
      <h1>Wrapping Rush jukebox</h1>

      <div className="jukebox-bar">
        <p className="jukebox-status" role="status" data-testid="jukebox-status" data-playing={playing !== null}>
          <span className="jukebox-label">Now playing</span>
          <span className="jukebox-now">{statusText(playing)}</span>
        </p>
        <button type="button" className="jukebox-stop" disabled={!playing} onClick={() => music.stop()}>
          Stop
        </button>
      </div>

      {silent && <p className="jukebox-warning">Sound is not available in this browser.</p>}

      <ul className="jukebox-songs">
        {SONGS.map((song, index) => (
          <li key={song.name} className="jukebox-song" data-playing={isPlaying(playing, index)}>
            <h2>{song.name}</h2>
            {voices(
              song.name,
              (option) => isPlaying(playing, index, option),
              (option) => play(index, option),
            )}
          </li>
        ))}
      </ul>

      <section className="jukebox-folder" data-testid="jukebox-folder" data-loaded={library !== null}>
        <h2 className="jukebox-heading">MIDI folder</h2>
        {library?.entries.length === 0 && (
          <p className="jukebox-note" data-testid="jukebox-empty">
            MIDI files placed in <code>public/assets/midis/</code> appear here.
          </p>
        )}
        {folderProblems?.map((problem) => (
          <p key={problem.file} className="jukebox-error">
            {problem.file}: {problem.error}
          </p>
        ))}
        {library && library.entries.length > 0 && (
          <ul className="jukebox-songs">
            {library.entries.map((entry) => {
              const chosen = entry.parts.find((part) => part.chosen)
              const index = chosen ? indexOf(entry, chosen, false) : -1
              const sounding = isPlaying(playing, index) || entry.parts.some((part) => isPlaying(playing, indexOf(entry, part, true)))
              return (
                <li key={entry.file} className="jukebox-song" data-file={entry.file} data-playing={sounding}>
                  <h3>{entry.name}</h3>
                  <p className="jukebox-file">{entry.file}</p>
                  {entry.error && <p className="jukebox-error">{entry.error}</p>}
                  {chosen &&
                    voices(
                      entry.name,
                      (option) => isPlaying(playing, index, option),
                      (option) => playPart(entry, chosen, false, option),
                    )}
                  {partsPanel(entry, library.settings)}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}
