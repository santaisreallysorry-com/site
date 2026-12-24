import { formatNumber } from '../game/format'

export interface HudData {
  energy: number
  maxEnergy: number
  rush: number
  cheer: number
  canes: number
  wrapped: number
}

export default function Hud({ data }: { data: HudData }) {
  const fraction = data.maxEnergy > 0 ? Math.min(1, Math.max(0, data.energy / data.maxEnergy)) : 0
  const low = fraction < 0.25
  const energy = Math.max(0, Math.ceil(data.energy))
  const rush = Math.max(1, data.rush).toFixed(1)
  const hot = data.rush >= 1.05

  return (
    <div className="hud">
      <div className="hud-top">
        <div
          className={low ? 'hud-energy hud-energy-low' : 'hud-energy'}
          role="progressbar"
          aria-label="Cocoa"
          aria-valuemin={0}
          aria-valuemax={Math.round(data.maxEnergy)}
          aria-valuenow={energy}
        >
          <div className="hud-energy-fill" style={{ width: `${fraction * 100}%` }} />
          <div className="hud-energy-label">
            <span>☕ Cocoa</span>
            <span className="hud-energy-value">{energy}</span>
          </div>
        </div>
        <div className={hot ? 'hud-rush hud-rush-hot' : 'hud-rush'} aria-label="Rush">
          <span>Rush</span>
          <span className="hud-rush-value">×{rush}</span>
        </div>
      </div>
      <div className="hud-counters">
        <div className="hud-counter hud-counter-cheer" aria-label="Cheer">
          <span className="hud-icon">⭐</span>
          <span className="hud-value">{formatNumber(data.cheer)}</span>
        </div>
        {data.canes > 0 && (
          <div className="hud-counter hud-counter-canes" aria-label="Candy Canes">
            <span className="hud-icon">🍬</span>
            <span className="hud-value">{formatNumber(data.canes)}</span>
          </div>
        )}
        <div className="hud-counter hud-counter-wrapped" aria-label="Wrapped">
          <span className="hud-icon">🎁</span>
          <span className="hud-value">{formatNumber(data.wrapped)}</span>
        </div>
      </div>
    </div>
  )
}
