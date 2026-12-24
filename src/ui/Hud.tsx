export interface HudData {
  energy: number
  maxEnergy: number
  cheer: number
  canes: number
  wrapped: number
}

function formatCount(value: number): string {
  return Math.max(0, Math.floor(value)).toLocaleString('en-US')
}

export default function Hud({ data }: { data: HudData }) {
  const fraction = data.maxEnergy > 0 ? Math.min(1, Math.max(0, data.energy / data.maxEnergy)) : 0
  const low = fraction < 0.25
  const energy = Math.max(0, Math.ceil(data.energy))

  return (
    <div className="hud">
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
      <div className="hud-counters">
        <div className="hud-counter" aria-label="Cheer">
          <span className="hud-icon">⭐</span>
          <span className="hud-value">{formatCount(data.cheer)}</span>
        </div>
        {data.canes > 0 && (
          <div className="hud-counter" aria-label="Candy Canes">
            <span className="hud-icon">🍬</span>
            <span className="hud-value">{formatCount(data.canes)}</span>
          </div>
        )}
        <div className="hud-counter" aria-label="Wrapped">
          <span className="hud-icon">🎁</span>
          <span className="hud-value">{formatCount(data.wrapped)}</span>
        </div>
      </div>
    </div>
  )
}
