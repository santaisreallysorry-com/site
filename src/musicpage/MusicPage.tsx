import { useEffect, useState } from 'react'
import { installMidiLibrary, type InstalledMidiLibrary, type MidiEntry } from '../audio/midiLibrary'
import { VOICES, music, type Playing, type Voice } from '../audio/music'
import { sfx } from '../audio/sfx'
import { SONGS } from '../audio/songs'
import { VOICE_LABELS, isPlaying, partRange, partSuffix, statusText } from './status'

const PAGE_DEPTH = 1

function PartsTable({ entry }: { entry: MidiEntry }) {
  if (entry.parts.length === 0) return null
  return (
    <details className="jukebox-parts">
      <summary>Parts ({entry.parts.length})</summary>
      <div className="jukebox-parts-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">
                <abbr title="Track">Tr</abbr>
              </th>
              <th scope="col">
                <abbr title="Channel">Ch</abbr>
              </th>
              <th scope="col">Name</th>
              <th scope="col">Notes</th>
              <th scope="col">Range</th>
              <th scope="col">Suffix</th>
            </tr>
          </thead>
          <tbody>
            {entry.parts.map((part) => (
              <tr key={partSuffix(part)} data-chosen={part.chosen}>
                <td>{part.track}</td>
                <td>{part.channel}</td>
                <td className="jukebox-part-name" title={part.name ?? undefined}>
                  {part.name ?? '–'}
                </td>
                <td>{part.notes}</td>
                <td>{partRange(part)}</td>
                <td>
                  <code>{partSuffix(part)}</code>
                  {part.chosen && <span className="jukebox-chosen">in use</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="jukebox-hint">
        To use another part, add its suffix before the extension, for example{' '}
        <code>
          {entry.name}
          {partSuffix(entry.parts[0])}.mid
        </code>
        .
      </p>
    </details>
  )
}

export default function MusicPage() {
  const [playing, setPlaying] = useState<Playing | null>(() => music.playing())
  const [silent, setSilent] = useState(false)
  const [library, setLibrary] = useState<InstalledMidiLibrary | null>(null)

  useEffect(() => music.subscribe(() => setPlaying(music.playing())), [])

  useEffect(() => {
    let live = true
    void installMidiLibrary(music, PAGE_DEPTH).then((loaded) => {
      if (live) setLibrary(loaded)
    })
    return () => {
      live = false
    }
  }, [])

  const play = (index: number, voice: Voice) => {
    sfx.unlock()
    music.play(index, voice)
    setSilent(music.playing() === null)
  }

  const voices = (name: string, index: number) => (
    <div className="jukebox-voices">
      {VOICES.map((voice) => (
        <button
          key={voice}
          type="button"
          className="jukebox-voice"
          aria-label={`${name}, ${VOICE_LABELS[voice]}`}
          aria-pressed={isPlaying(playing, index, voice)}
          onClick={() => play(index, voice)}
        >
          {VOICE_LABELS[voice]}
        </button>
      ))}
    </div>
  )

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
            {voices(song.name, index)}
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
              const index = entry.song ? library.indexes[library.songs.indexOf(entry.song)] : -1
              return (
                <li
                  key={entry.file}
                  className="jukebox-song"
                  data-file={entry.file}
                  data-playing={isPlaying(playing, index)}
                >
                  <h3>{entry.name}</h3>
                  <p className="jukebox-file">{entry.file}</p>
                  {entry.error && <p className="jukebox-error">{entry.error}</p>}
                  {entry.song && voices(entry.name, index)}
                  <PartsTable entry={entry} />
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </main>
  )
}
