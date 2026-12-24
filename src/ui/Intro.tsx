import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import './screens.css'

const LETTER = [
  'I owe you an apology, and a present.',
  'Last night the elves found my private eggnog reserve. The "quick toast to a good year" became karaoke on the conveyor belt, a forklift race through the ribbon aisle, and a dare involving Blitzen that we have all agreed never to mention again.',
  'This morning the wrapping department is three days behind, half the crew is asleep in the tinsel, and Mrs. Claus has hidden the aspirin.',
  'Your gift is in that pile somewhere, unwrapped. Could you lend a hand? Wrap what you can, keep the cocoa flowing, and help us save Christmas.',
]

export default function Intro() {
  const finishIntro = useStore((s) => s.finishIntro)
  const letterRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const [hasMore, setHasMore] = useState(false)

  useEffect(() => {
    const letter = letterRef.current
    const text = textRef.current
    if (!letter || !text) return
    const update = () => {
      setHasMore(letter.scrollHeight - letter.clientHeight - letter.scrollTop > 6)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(letter)
    observer.observe(text)
    letter.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      letter.removeEventListener('scroll', update)
    }
  }, [])

  return (
    <div className="screen">
      <div className="intro-body">
        <div className="intro-card">
          <div className="intro-paper">
            <div className="intro-head">
              <span className="intro-emoji" aria-hidden="true">
                🎅
              </span>
              <h1 className="intro-heading">Santa is Really Sorry</h1>
              <span className="intro-emoji" aria-hidden="true">
                🥛
              </span>
            </div>
            <div className="intro-scroll">
              <div className="intro-letter" tabIndex={0} ref={letterRef}>
                <div className="intro-text" ref={textRef}>
                <p className="intro-greeting">Dear friend,</p>
                {LETTER.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                <p className="intro-sign">
                  Deeply, sincerely sorry,
                  <br />
                  <span className="intro-signature">Santa</span>
                </p>
                <p className="intro-ps">P.S. The elves are sorry too. Mostly.</p>
                </div>
              </div>
              {hasMore && (
                <span className="intro-more" aria-hidden="true">
                  ▼
                </span>
              )}
            </div>
            <div className="intro-foot">
              <span className="intro-emoji" aria-hidden="true">
                🦌
              </span>
              <button type="button" className="btn btn-primary intro-btn" onClick={finishIntro}>
                I'll help wrap
              </button>
              <span className="intro-emoji" aria-hidden="true">
                🎁
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
