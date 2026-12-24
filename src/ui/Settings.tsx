import { useState } from 'react'
import { sfx } from '../audio/sfx'
import { useStore } from '../state/store'
import './screens.css'

export default function Settings({ onClose }: { onClose: () => void }) {
  const resetGame = useStore((s) => s.resetGame)
  const [confirming, setConfirming] = useState(false)
  const [muted, setMuted] = useState(() => sfx.isMuted())

  const onSound = () => {
    const next = !muted
    sfx.setMuted(next)
    setMuted(next)
    if (!next) sfx.click()
  }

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
        <button type="button" className="btn scr-btn" aria-pressed={!muted} onClick={onSound}>
          {muted ? 'Sound: Off' : 'Sound: On'}
        </button>
        <button
          type="button"
          className={confirming ? 'btn scr-btn settings-danger' : 'btn scr-btn'}
          onClick={onReset}
        >
          {confirming ? 'Tap again to reset' : 'Reset Progress'}
        </button>
        <button type="button" className="btn btn-primary scr-btn" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  )
}
