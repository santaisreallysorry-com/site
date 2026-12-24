import { useState } from 'react'
import { useStore } from '../state/store'
import HomeScreenTip from './HomeScreenTip'
import Settings from './Settings'
import { useHomeScreenTip } from './useHomeScreenTip'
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
  const tip = useHomeScreenTip()
  const hasProgress = save.stats.shifts > 0 || save.cheer > 0 || save.canes > 0

  return (
    <div className="screen">
      <div className={tip.visible ? 'scr-body title-body has-tip' : 'scr-body title-body'}>
        <button
          type="button"
          className="title-gear"
          aria-label="Settings"
          onClick={() => setSettingsOpen(true)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
              <rect
                key={angle}
                x="10.3"
                y="1.4"
                width="3.4"
                height="4.6"
                rx="0.9"
                fill="currentColor"
                transform={`rotate(${angle} 12 12)`}
              />
            ))}
            <circle cx="12" cy="12" r="5.6" fill="none" stroke="currentColor" strokeWidth="3.8" />
          </svg>
        </button>
        {tip.visible && <HomeScreenTip onDismiss={tip.dismiss} />}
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
