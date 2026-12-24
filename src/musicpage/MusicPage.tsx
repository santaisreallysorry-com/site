import { useEffect, useState } from 'react'
import { VOICES, music, type Playing, type Voice } from '../audio/music'
import { sfx } from '../audio/sfx'
import { SONGS } from '../audio/songs'
import { VOICE_LABELS, isPlaying, statusText } from './status'

export default function MusicPage() {
  const [playing, setPlaying] = useState<Playing | null>(() => music.playing())
  const [silent, setSilent] = useState(false)

  useEffect(() => music.subscribe(() => setPlaying(music.playing())), [])

  const play = (index: number, voice: Voice) => {
    sfx.unlock()
    music.play(index, voice)
    setSilent(music.playing() === null)
  }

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
            <div className="jukebox-voices">
              {VOICES.map((voice) => (
                <button
                  key={voice}
                  type="button"
                  className="jukebox-voice"
                  aria-label={`${song.name}, ${VOICE_LABELS[voice]}`}
                  aria-pressed={isPlaying(playing, index, voice)}
                  onClick={() => play(index, voice)}
                >
                  {VOICE_LABELS[voice]}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </main>
  )
}
