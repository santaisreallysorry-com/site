import { formatNumber } from '../game/format'
import { useStore } from '../state/store'
import './screens.css'

export default function Summary() {
  const save = useStore((s) => s.save)
  const lastResult = useStore((s) => s.lastResult)
  const go = useStore((s) => s.go)
  const cheer = lastResult?.cheer ?? 0
  const canes = lastResult?.canes ?? 0
  const wrapped = lastResult?.wrapped ?? 0

  return (
    <div className="screen">
      <div className="scr-body summary-body">
        <h1 className="scr-heading">Shift over</h1>
        <div className="summary-results">
          <div className="summary-row">
            <span className="summary-icon">⭐</span>
            <span className="summary-value summary-cheer">+{formatNumber(cheer)}</span>
            <span className="summary-label">Cheer</span>
          </div>
          {canes > 0 && (
            <div className="summary-row">
              <span className="summary-icon">🍬</span>
              <span className="summary-value summary-canes">+{formatNumber(canes)}</span>
              <span className="summary-label">Candy Canes</span>
            </div>
          )}
          <div className="summary-row">
            <span className="summary-icon">🎁</span>
            <span className="summary-value">{formatNumber(wrapped)}</span>
            <span className="summary-label">Presents wrapped</span>
          </div>
        </div>
        <div className="summary-totals">
          <span className="summary-totals-label">You have</span>
          <span className="summary-total">⭐ {formatNumber(save.cheer)}</span>
          <span className="summary-total">🍬 {formatNumber(save.canes)}</span>
        </div>
        <div className="scr-actions">
          <button type="button" className="btn btn-primary scr-btn" onClick={() => go('tree')}>
            Tech Tree
          </button>
          <button type="button" className="btn scr-btn" onClick={() => go('shift')}>
            Wrap Again
          </button>
        </div>
      </div>
    </div>
  )
}
