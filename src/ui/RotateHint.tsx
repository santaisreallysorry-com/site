import { useStore } from '../state/store'
import { useNeedsRotate } from './useNeedsRotate'

export default function RotateHint() {
  const needsRotate = useNeedsRotate()
  const dismiss = useStore((s) => s.dismissRotateHint)
  if (!needsRotate) return null
  return (
    <div className="rotate-hint" role="dialog" aria-modal="true">
      <div className="rotate-hint-card">
        <div className="rotate-hint-phone" aria-hidden="true" />
        <h2>Turn your phone sideways</h2>
        <p>Wrapping Rush plays best in landscape.</p>
        <button className="btn btn-primary" onClick={dismiss}>
          Play anyway
        </button>
      </div>
    </div>
  )
}
