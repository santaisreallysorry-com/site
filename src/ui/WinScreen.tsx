import { formatNumber } from '../game/format'
import {
  SCORE_PHONE_DISPLAY,
  encodeWinCode,
  formatScore,
  scoreSmsLink,
  toWinRecord,
} from '../game/winCode'
import { useStore } from '../state/store'
import './screens.css'

export default function WinScreen() {
  const save = useStore((s) => s.save)
  const go = useStore((s) => s.go)
  const record = save.win ?? toWinRecord(save.stats)

  return (
    <div className="screen">
      <div className="scr-body win-body">
        <div className="win-head">
          <h1 className="scr-heading win-heading">The sleigh is loaded!</h1>
          <p className="win-sub">
            Text your score and code to <strong className="win-phone">{SCORE_PHONE_DISPLAY}</strong>
          </p>
          <p className="win-note">Some of you arctic animal fact haters may need to unblock this number!</p>
          <div className="win-claim">
            <div className="win-claim-cell">
              <span className="win-claim-label">Score</span>
              <span className="win-claim-value" data-testid="win-score">
                {formatScore(record)}
              </span>
            </div>
            <div className="win-claim-cell">
              <span className="win-claim-label">Code</span>
              <span className="win-claim-value win-code" data-testid="win-code">
                {encodeWinCode(record)}
              </span>
            </div>
          </div>
          <a className="btn win-text-btn" href={scoreSmsLink(record)}>
            Text it
          </a>
        </div>
        <div className="win-stats">
          <div className="win-stat">
            <span className="win-stat-value">{formatScore(record)}</span>
            <span className="win-stat-label">Wrapping time</span>
          </div>
          <div className="win-stat">
            <span className="win-stat-value">{formatNumber(record.shifts)}</span>
            <span className="win-stat-label">Shifts</span>
          </div>
          <div className="win-stat">
            <span className="win-stat-value">{formatNumber(record.wrapped)}</span>
            <span className="win-stat-label">Presents wrapped</span>
          </div>
          <div className="win-stat">
            <span className="win-stat-value">{formatNumber(save.stats.cheerEarned)}</span>
            <span className="win-stat-label">Cheer earned</span>
          </div>
        </div>
        <div className="scr-actions">
          <button type="button" className="btn btn-primary scr-btn" onClick={() => go('tree')}>
            Keep Playing
          </button>
        </div>
      </div>
    </div>
  )
}
