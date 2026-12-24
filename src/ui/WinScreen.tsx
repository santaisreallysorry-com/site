import { formatNumber, formatTime } from '../game/format'
import { useStore } from '../state/store'
import './screens.css'

export default function WinScreen() {
  const stats = useStore((s) => s.save.stats)
  const go = useStore((s) => s.go)

  return (
    <div className="screen">
      <div className="scr-body win-body">
        <div className="win-head">
          <h1 className="scr-heading win-heading">The sleigh is loaded!</h1>
          <p className="win-sub">Every present wrapped and ready to fly. Nice work, elf.</p>
        </div>
        <div className="win-stats">
          <div className="win-stat">
            <span className="win-stat-value">{formatNumber(stats.shifts)}</span>
            <span className="win-stat-label">Shifts</span>
          </div>
          <div className="win-stat">
            <span className="win-stat-value">{formatNumber(stats.wrapped)}</span>
            <span className="win-stat-label">Presents wrapped</span>
          </div>
          <div className="win-stat">
            <span className="win-stat-value">{formatNumber(stats.cheerEarned)}</span>
            <span className="win-stat-label">Cheer earned</span>
          </div>
          <div className="win-stat">
            <span className="win-stat-value">{formatTime(stats.playSeconds)}</span>
            <span className="win-stat-label">Play time</span>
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
