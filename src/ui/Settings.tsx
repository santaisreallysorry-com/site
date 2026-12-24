import { useEffect, useState } from 'react'
import { useStore } from '../state/store'
import { isStandalone, readPlatform } from './platform'
import './screens.css'

function fullscreenOffered(): boolean {
  return document.fullscreenEnabled === true && !isStandalone(readPlatform())
}

function lockLandscape() {
  try {
    screen.orientation.lock('landscape').catch(() => undefined)
  } catch {
    return
  }
}

function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined)
      return
    }
    document.documentElement
      .requestFullscreen()
      .then(lockLandscape)
      .catch(() => undefined)
  } catch {
    return
  }
}

export default function Settings({ onClose }: { onClose: () => void }) {
  const resetGame = useStore((s) => s.resetGame)
  const [confirming, setConfirming] = useState(false)
  const [offerFullscreen] = useState(fullscreenOffered)
  const [fullscreen, setFullscreen] = useState(() => document.fullscreenElement !== null)

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement !== null)
    update()
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])

  const onReset = () => {
    if (!confirming) {
      setConfirming(true)
      return
    }
    resetGame()
    onClose()
  }

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div
        className="settings-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="settings-title">Settings</h2>
        <p className="settings-note">
          {confirming
            ? 'This erases all Cheer, Candy Canes and upgrades. It cannot be undone.'
            : 'Your progress is saved on this device.'}
        </p>
        <div className="settings-row">
          {offerFullscreen && (
            <button type="button" className="btn scr-btn" onClick={toggleFullscreen}>
              {fullscreen ? 'Exit full screen' : 'Full screen'}
            </button>
          )}
          <button
            type="button"
            className={confirming ? 'btn scr-btn settings-danger' : 'btn scr-btn'}
            onClick={onReset}
          >
            {confirming ? 'Tap again to reset' : 'Reset Progress'}
          </button>
        </div>
        <button type="button" className="btn btn-primary scr-btn" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}
