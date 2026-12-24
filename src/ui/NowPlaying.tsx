import { useEffect, useState } from 'react'
import { music } from '../audio/music'

const SHOW_MS = 4500

export default function NowPlaying() {
  const [song, setSong] = useState<string | null>(null)
  const [shown, setShown] = useState(0)
  const [visible, setVisible] = useState(false)

  useEffect(
    () =>
      music.subscribe((name) => {
        if (name === null) return
        setSong(name)
        setShown((n) => n + 1)
        setVisible(true)
      }),
    [],
  )

  useEffect(() => {
    if (shown === 0) return
    const timer = window.setTimeout(() => setVisible(false), SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [shown])

  if (!song) return null
  return (
    <div className={visible ? 'now-playing is-visible' : 'now-playing'} role="status" aria-hidden={!visible}>
      <span className="now-playing-note" aria-hidden="true">
        🎵
      </span>
      <span className="now-playing-text">
        <span className="now-playing-label">Now playing</span>
        <span className="now-playing-name">{song}</span>
      </span>
      <button
        type="button"
        className="now-playing-next"
        aria-label="Next song"
        tabIndex={visible ? 0 : -1}
        onClick={() => music.next()}
      >
        ⏭
      </button>
    </div>
  )
}
