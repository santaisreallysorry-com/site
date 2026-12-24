import { useState } from 'react'
import { useStore } from '../state/store'
import Settings from './Settings'
import './screens.css'

const HOW_TO = [
  'Tap to move your wrapping zone',
  'Every tap wraps the presents inside it',
  'Taps and time use up cocoa',
  'Spend Cheer in the tech tree',
]

export default function Title() {
  const save = useStore((s) => s.save)
  const go = useStore((s) => s.go)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const hasProgress = save.stats.shifts > 0 || save.cheer > 0 || save.canes > 0

  return (
    <div className="screen">
      <div className="scr-body title-body">
        <button
          type="button"
          className="title-gear"
          aria-label="Settings"
          onClick={() => setSettingsOpen(true)}
        >
          ⚙
        </button>
        <div className="title-head">
          <h1 className="title-name">
            <span className="title-name-top">Wrapping</span>{' '}
            <span className="title-name-rush">Rush</span>
          </h1>
          <p className="title-pitch">
            The elves are sleeping it off. Wrap fast, earn Cheer and load the sleigh!
          </p>
          <div className="title-links">
            {save.won && (
              <button type="button" className="title-badge" onClick={() => go('win')}>
                Sleigh loaded · see score
              </button>
            )}
            <button type="button" className="btn title-letter" onClick={() => go('intro')}>
              <span aria-hidden="true">✉️ </span>Santa's letter
            </button>
          </div>
        </div>
        <ol className="title-howto">
          {HOW_TO.map((line, i) => (
            <li key={line}>
              <span className="title-step">{i + 1}</span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
        <div className="scr-actions">
          <button type="button" className="btn btn-primary scr-btn" onClick={() => go('shift')}>
            {hasProgress ? 'Continue' : 'Start'}
          </button>
          {hasProgress && (
            <button type="button" className="btn scr-btn" onClick={() => go('tree')}>
              Tech Tree
            </button>
          )}
        </div>
      </div>
      {settingsOpen && <Settings onClose={() => setSettingsOpen(false)} />}
    </div>
  )
}
