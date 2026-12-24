import { memo, useEffect, useState } from 'react'

const QUIP_INTERVAL_MS = 3600

const QUIPS = [
  'hic!',
  'one more nog...',
  'seen my hat?',
  "floor's wobbly",
  'wrapped a shoe',
  'shh... napping',
  'is it Tuesday?',
  'tape is minty',
  "I'm fine. FINE.",
  "nog o'clock!",
  'which way up?',
  'Santa who?',
  'the bow winked',
  'hic... pardon',
]

const INK = '#4b2716'
const CREAM = '#fff5dc'
const RED = '#e5202f'
const RED_DEEP = '#9c0b1e'
const GREEN = '#2fb277'
const PINE = '#137250'
const GOLD = '#ffcb2e'
const ROSY = '#ff9aa5'
const NOSE = '#ff5561'

function Swayer() {
  const skin = '#f7cfa4'
  return (
    <svg className="hud-elf hud-elf-a" viewBox="0 0 54 64">
      <path d="M19.5 50v9M28.5 50v9" stroke={CREAM} strokeWidth="4" />
      <path d="M17.5 54h4M26.5 56h4" stroke={RED} strokeWidth="1.6" />
      <path
        d="M22 62.5h-7.5q-3 0-2.6-3 .5-2.6 3.1-2.4-1.2 1.2-.6 2.4H22zM26 62.5h7.5q3 0 2.6-3-.5-2.6-3.1-2.4 1.2 1.2.6 2.4H26z"
        fill={RED_DEEP}
      />
      <g className="hud-elf-a-arm">
        <path d="M17 39q-6 4-6.5 11" stroke={GREEN} strokeWidth="4.6" strokeLinecap="round" fill="none" />
        <circle cx="10.5" cy="51" r="2.7" fill={skin} />
      </g>
      <path d="M13.5 54q-1-13 4.5-18h12q5.5 5 4.5 18z" fill={GREEN} />
      <path d="M13.8 47h20.4" stroke={INK} strokeWidth="3" />
      <rect x="21.5" y="44.8" width="5" height="4.4" rx="1" fill={GOLD} />
      <path d="M16.5 36l3.8 4.5 3.7-3.5 3.7 3.5 3.8-4.5z" fill={CREAM} />
      <g className="hud-elf-a-head">
        <path d="M14.5 21.5l-9-5.5 6.5 11zM33.5 21.5l9-5.5-6.5 11z" fill={skin} />
        <circle cx="24" cy="24" r="11.5" fill={skin} />
        <circle cx="16" cy="28" r="2.8" fill={ROSY} />
        <circle cx="32" cy="28" r="2.8" fill={ROSY} />
        <circle cx="19.3" cy="23.8" r="1.9" fill={INK} />
        <circle cx="28.7" cy="23.8" r="1.9" fill={INK} />
        <path d="M16.3 24.3a3 3 0 0 1 6 0zM25.7 23.3a3 3 0 0 1 6 0z" fill="#e3ae7e" />
        <path d="M16 24.3h6.6M25.4 23.3h6.6" stroke={INK} strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="24" cy="27.3" r="2.3" fill={NOSE} />
        <path d="M19.5 30.8q4.5 5 9-.8-4.5 1.3-9 .8z" fill={RED_DEEP} />
        <g className="hud-elf-a-hat">
          <path d="M13.5 15.5q2-12.5 13.5-13.5 8.5 0 11.5 9.5l-4.5 1q-3-5-6-3l3 7.5z" fill={RED} />
          <rect x="11.5" y="13" width="22" height="5.4" rx="2.7" fill={CREAM} />
          <circle cx="36.5" cy="12.8" r="3" fill={GOLD} />
        </g>
      </g>
      <g className="hud-elf-a-mug">
        <path d="M32 39q5 6 8.5 5" stroke={GREEN} strokeWidth="4.6" strokeLinecap="round" fill="none" />
        <path d="M49.5 37.5q3.5 0 3.5 3.2t-3.5 3.2" stroke={CREAM} strokeWidth="2" fill="none" />
        <path d="M39.5 35h10v10q0 2-2 2h-6q-2 0-2-2z" fill={RED} />
        <path d="M39.5 40h10" stroke={CREAM} strokeWidth="2.2" />
        <path d="M38.5 35.5q-.5-3 2.5-3 1-2.5 3.7-1.5 2.5-1.5 4 .8 2.8.2 1.8 3.7z" fill={CREAM} />
        <circle cx="41" cy="45" r="2.7" fill={skin} />
        <circle className="hud-elf-a-drop" cx="44" cy="28.5" r="1.5" fill={CREAM} />
      </g>
    </svg>
  )
}

function Zed({ order }: { order: string }) {
  return (
    <g className={`hud-elf-z hud-elf-z${order}`} fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d="M70 6h5l-5 6h5" stroke={INK} strokeWidth="3.2" />
      <path d="M70 6h5l-5 6h5" stroke={GOLD} strokeWidth="1.5" />
    </g>
  )
}

function Sleeper() {
  const skin = '#c98a5c'
  return (
    <svg className="hud-elf hud-elf-b" viewBox="0 0 92 42">
      <path d="M9 31h14M8 36h15" stroke={CREAM} strokeWidth="4.2" />
      <path d="M14 28.9v4.2M18 33.9v4.2" stroke={RED} strokeWidth="1.6" />
      <path
        d="M9.5 33.2V28q0-3-3-2.8-2.6.3-2.6 3 1.3-1 2.4-.4v5.4zM8.5 38.2V33q0-3-3-2.8-2.6.3-2.6 3 1.3-1 2.4-.4v5.4z"
        fill={PINE}
      />
      <g className="hud-elf-b-body">
        <path d="M20 39.5q-3-14 8-15l20-1q8.5 1 8.5 16z" fill={RED} />
        <rect x="30" y="22.5" width="17" height="17" rx="1.5" fill={GOLD} />
        <path d="M38.5 22.5v17M30 31h17" stroke={PINE} strokeWidth="2.8" />
        <path d="M38.5 22.5q-5.5-6.5-7.5-2 1 3.5 7.5 2zM38.5 22.5q5.5-6.5 7.5-2-1 3.5-7.5 2z" fill={PINE} />
        <path d="M53 29q-6-8-14-2" stroke="#c9122a" strokeWidth="5" strokeLinecap="round" fill="none" />
        <circle cx="38.5" cy="27.5" r="2.9" fill={skin} />
      </g>
      <g transform="translate(65 27) rotate(80)">
        <g className="hud-elf-b-head">
          <path d="M-9.5-2.5l-9-5.5 6.5 11z" fill={skin} />
          <circle r="11.5" fill={skin} />
          <circle cx="-8" cy="4" r="2.7" fill={ROSY} />
          <circle cx="8" cy="4" r="2.7" fill={ROSY} />
          <path
            d="M-7.5-.5q2.4 2.4 4.8 0M2.7-.5q2.4 2.4 4.8 0"
            stroke={INK}
            strokeWidth="1.3"
            strokeLinecap="round"
            fill="none"
          />
          <circle cy="3.3" r="2.2" fill={NOSE} />
          <ellipse className="hud-elf-b-mouth" cy="7.6" rx="1.9" ry="2.3" fill={RED_DEEP} />
          <path d="M-10.5-8.5q2-12.5 12.5-14.5 8.5-.5 11 8l-4.5 1.5q-3-4.5-5.5-2.5l3 7.5z" fill={PINE} />
          <rect x="-11.5" y="-13.5" width="23" height="5.4" rx="2.7" fill={CREAM} />
          <circle cx="12" cy="-15.5" r="3" fill={GOLD} />
        </g>
      </g>
      <Zed order="1" />
      <Zed order="2" />
      <Zed order="3" />
    </svg>
  )
}

function Dangler() {
  const skin = '#8f5a3c'
  return (
    <svg className="hud-elf hud-elf-c" viewBox="0 0 44 84">
      <path d="M22 0v14" stroke={NOSE} strokeWidth="1.8" />
      <g transform="rotate(180 22 42)">
        <path d="M19 57l2 13M25 57l-2 13" stroke={CREAM} strokeWidth="3.8" />
        <path
          d="M22 69.5h-6.5q-2.6 0-2.4 2.7.3 2.3 2.6 2.3H22zM22 69.5h6.5q2.6 0 2.4 2.7-.3 2.3-2.6 2.3H22z"
          fill={RED_DEEP}
        />
        <g className="hud-elf-c-arms">
          <path
            d="M17.5 45Q10.5 40 8.5 27M26.5 45Q33.5 40 35.5 27"
            stroke="#f5b300"
            strokeWidth="4.2"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="8.3" cy="25.5" r="2.6" fill={skin} />
          <circle cx="35.7" cy="25.5" r="2.6" fill={skin} />
        </g>
        <path d="M13.5 58q-1-11.5 4-16h9q5 4.5 4 16z" fill={GOLD} />
        <path d="M13.6 52.5h16.8" stroke={RED_DEEP} strokeWidth="2.8" />
        <path d="M13.5 30.5l-8.5-4.5 6 10zM30.5 30.5l8.5-4.5-6 10z" fill={skin} />
        <circle cx="22" cy="32.5" r="10.5" fill={skin} />
        <circle cx="14.8" cy="36" r="2.5" fill={ROSY} />
        <circle cx="29.2" cy="36" r="2.5" fill={ROSY} />
        <circle cx="17.7" cy="31.5" r="2.7" fill={CREAM} />
        <circle cx="26.3" cy="31.5" r="2.7" fill={CREAM} />
        <circle cx="18.3" cy="31.2" r="1.3" fill={INK} />
        <circle cx="25.7" cy="32" r="1.3" fill={INK} />
        <circle cx="22" cy="35" r="2.1" fill={NOSE} />
        <path d="M17.5 38q4.5 5.5 9 0z" fill={CREAM} />
        <g className="hud-elf-c-hat">
          <path d="M13 24.5q3-13 9-21 6 8 9 21z" fill={PINE} />
          <rect x="11" y="20.5" width="22" height="5.2" rx="2.6" fill={CREAM} />
          <circle cx="22" cy="4" r="3" fill={RED} />
        </g>
      </g>
      <path d="M22 14q-5.5-3.5-6 0 .5 3.5 6 0zM22 14q5.5-3.5 6 0-.5 3.5-6 0z" fill={NOSE} />
    </svg>
  )
}

export default memo(function TipsyElves() {
  const [quip, setQuip] = useState(0)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setQuip((current) => (current + 1) % QUIPS.length)
    }, QUIP_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div className="hud-elves" aria-hidden="true">
      <div className="hud-elves-bubble" key={quip}>
        {QUIPS[quip]}
      </div>
      <Dangler />
      <div className="hud-elves-floor">
        <Swayer />
        <Sleeper />
      </div>
    </div>
  )
})
