import { useStore } from '../state/store'

export default function Intro() {
  const finishIntro = useStore((s) => s.finishIntro)
  return (
    <div className="screen">
      <button type="button" className="btn btn-primary" onClick={finishIntro}>
        I'll help
      </button>
    </div>
  )
}
