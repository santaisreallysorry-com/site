import type { CSSProperties, ReactNode } from 'react'

export const INK = '#4b2716'
export const CREAM = '#fff5dc'
export const RED = '#e5202f'
export const RED_DEEP = '#9c0b1e'
export const GREEN = '#2fb277'
export const PINE = '#137250'
export const GOLD = '#ffcb2e'
export const ROSY = '#ff9aa5'
export const NOSE = '#ff5561'
export const TAPE = '#ffe9a3'
export const SHADE = '#031f17'

export interface Look {
  skin: string
  lid: string
  line: string
  mouth: string
  tunic: string
  sleeve: string
  belt: string
  buckle: string
  hat: string
  pom: string
  shoe: string
}

export const HOLLY: Look = {
  skin: '#f7cfa4',
  lid: '#e3ae7e',
  line: INK,
  mouth: RED_DEEP,
  tunic: GREEN,
  sleeve: '#27a06a',
  belt: INK,
  buckle: GOLD,
  hat: RED,
  pom: GOLD,
  shoe: RED_DEEP,
}

export const BERRY: Look = {
  skin: '#c98a5c',
  lid: '#b0744a',
  line: INK,
  mouth: RED_DEEP,
  tunic: RED,
  sleeve: '#c9122a',
  belt: INK,
  buckle: GOLD,
  hat: PINE,
  pom: GOLD,
  shoe: PINE,
}

export const TINSEL: Look = {
  skin: '#8f5a3c',
  lid: '#754630',
  line: '#2b1309',
  mouth: CREAM,
  tunic: GOLD,
  sleeve: '#f5b300',
  belt: RED_DEEP,
  buckle: CREAM,
  hat: PINE,
  pom: RED,
  shoe: RED_DEEP,
}

export type Eyes = 'droopy' | 'closed' | 'happy' | 'wide'
export type Mouth = 'grin' | 'o' | 'smile' | 'wobble'
export type HatShape = 'droop' | 'straight' | 'none'

export function motion(
  origin: [number, number] | null,
  vars: Record<string, string> = {},
): CSSProperties {
  const style: Record<string, string> = {}
  if (origin) style.transformOrigin = `${origin[0]}px ${origin[1]}px`
  for (const [name, value] of Object.entries(vars)) style[`--${name}`] = value
  return style as CSSProperties
}

export function Part({
  w,
  h,
  className,
  children,
}: {
  w: number
  h: number
  className?: string
  children: ReactNode
}) {
  return (
    <svg
      className={className ? `elf-part ${className}` : 'elf-part'}
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: `calc(var(--u) * ${w})`, height: `calc(var(--u) * ${h})` }}
    >
      {children}
    </svg>
  )
}

export function At({
  x,
  y,
  turn = 0,
  scale = 1,
  children,
}: {
  x: number
  y: number
  turn?: number
  scale?: number
  children: ReactNode
}) {
  const turned = turn ? ` rotate(${turn})` : ''
  const scaled = scale !== 1 ? ` scale(${scale})` : ''
  return <g transform={`translate(${x} ${y})${turned}${scaled}`}>{children}</g>
}

export function Leg({ look, flip }: { look: Look; flip?: boolean }) {
  return (
    <g transform={flip ? 'scale(-1 1)' : undefined}>
      <path d="M0 0v9" stroke={CREAM} strokeWidth="4" />
      <path d="M-2 4h4" stroke={RED} strokeWidth="1.6" />
      <path d="M2.5 12.5h-7.5q-3 0-2.6-3 .5-2.6 3.1-2.4-1.2 1.2-.6 2.4H2.5z" fill={look.shoe} />
    </g>
  )
}

export function Legs({ look }: { look: Look }) {
  return (
    <>
      <At x={-4.5} y={-12.5}>
        <Leg look={look} />
      </At>
      <At x={4.5} y={-12.5}>
        <Leg look={look} flip />
      </At>
    </>
  )
}

export function Tunic({ look }: { look: Look }) {
  return (
    <>
      <path d="M-10.5-8.5q-1-13 4.5-18h12q5.5 5 4.5 18z" fill={look.tunic} />
      <path d="M-10.2-15.5h20.4" stroke={look.belt} strokeWidth="3" />
      <rect x="-2.5" y="-17.7" width="5" height="4.4" rx="1" fill={look.buckle} />
      <path d="M-7.5-26.5l3.8 4.5 3.7-3.5 3.7 3.5 3.8-4.5z" fill={CREAM} />
    </>
  )
}

export function Arm({
  look,
  d,
  hand,
  className,
  style,
  children,
}: {
  look: Look
  d: string
  hand: [number, number]
  className?: string
  style?: CSSProperties
  children?: ReactNode
}) {
  return (
    <g className={className} style={style}>
      <path d={d} stroke={look.sleeve} strokeWidth="4.6" strokeLinecap="round" fill="none" />
      {children}
      <circle cx={hand[0]} cy={hand[1]} r="2.7" fill={look.skin} />
    </g>
  )
}

export function Hat({ look, shape = 'droop' }: { look: Look; shape?: HatShape }) {
  if (shape === 'none') return null
  if (shape === 'straight') {
    return (
      <>
        <path d="M-9-8.5q3-13 9-21 6 8 9 21z" fill={look.hat} />
        <rect x="-11" y="-12" width="22" height="5.2" rx="2.6" fill={CREAM} />
        <circle cy="-29" r="3" fill={look.pom} />
      </>
    )
  }
  return (
    <>
      <path d="M-10.5-8.5q2-12.5 13.5-13.5 8.5 0 11.5 9.5l-4.5 1q-3-5-6-3l3 7.5z" fill={look.hat} />
      <rect x="-12.5" y="-11" width="22" height="5.4" rx="2.7" fill={CREAM} />
      <circle cx="12.5" cy="-11.2" r="3" fill={look.pom} />
    </>
  )
}

function EyePair({ look, eyes }: { look: Look; eyes: Eyes }) {
  if (eyes === 'closed' || eyes === 'happy') {
    const d =
      eyes === 'closed'
        ? 'M-7.5-.5q2.4 2.4 4.8 0M2.7-.5q2.4 2.4 4.8 0'
        : 'M-7.5.8q2.4-3 4.8 0M2.7.8q2.4-3 4.8 0'
    return <path d={d} stroke={look.line} strokeWidth="1.4" strokeLinecap="round" fill="none" />
  }
  if (eyes === 'wide') {
    return (
      <>
        <circle cx="-4.4" cy="-1" r="2.8" fill={CREAM} />
        <circle cx="4.4" cy="-1" r="2.8" fill={CREAM} />
        <circle cx="-3.8" cy="-1" r="1.4" fill={look.line} />
        <circle cx="4.6" cy="-.6" r="1.4" fill={look.line} />
      </>
    )
  }
  return (
    <>
      <circle cx="-4.7" cy="-.2" r="1.9" fill={look.line} />
      <circle cx="4.7" cy="-.2" r="1.9" fill={look.line} />
      <path d="M-7.7.3a3 3 0 0 1 6 0zM1.7-.7a3 3 0 0 1 6 0z" fill={look.lid} />
      <path d="M-8 .3h6.6M1.4-.7h6.6" stroke={look.line} strokeWidth="1.1" strokeLinecap="round" />
    </>
  )
}

function Lips({ look, mouth, className }: { look: Look; mouth: Mouth; className?: string }) {
  if (mouth === 'o') {
    return <ellipse className={className} cy="7.6" rx="1.9" ry="2.3" fill={look.mouth} />
  }
  if (mouth === 'smile') return <path className={className} d="M-4.5 5.8q4.5 5.5 9 0z" fill={look.mouth} />
  if (mouth === 'wobble') {
    return (
      <path
        className={className}
        d="M-4 7.5q1.3-1.8 2.7 0t2.6 0 2.7 0"
        stroke={look.mouth}
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
      />
    )
  }
  return <path className={className} d="M-4.5 6.8q4.5 5 9-.8-4.5 1.3-9 .8z" fill={look.mouth} />
}

export function Head({
  look,
  eyes = 'droopy',
  mouth = 'grin',
  hat = 'droop',
  ear = 'both',
  hatTurn = 0,
  hatClass,
  hatStyle,
  mouthClass,
}: {
  look: Look
  eyes?: Eyes
  mouth?: Mouth
  hat?: HatShape
  ear?: 'both' | 'left' | 'right'
  hatTurn?: number
  hatClass?: string
  hatStyle?: CSSProperties
  mouthClass?: string
}) {
  return (
    <>
      {ear !== 'right' && <path d="M-9.5-2.5l-9-5.5 6.5 11z" fill={look.skin} />}
      {ear !== 'left' && <path d="M9.5-2.5l9-5.5-6.5 11z" fill={look.skin} />}
      <circle r="11.5" fill={look.skin} />
      <circle cx="-8" cy="4" r="2.8" fill={ROSY} />
      <circle cx="8" cy="4" r="2.8" fill={ROSY} />
      <EyePair look={look} eyes={eyes} />
      <circle cy="3.3" r="2.3" fill={NOSE} />
      <Lips look={look} mouth={mouth} className={mouthClass} />
      <g transform={hatTurn ? `rotate(${hatTurn})` : undefined}>
        <g className={hatClass} style={hatStyle}>
          <Hat look={look} shape={hat} />
        </g>
      </g>
    </>
  )
}

export function Elf({
  look,
  eyes,
  mouth,
  hat,
  headClass,
  headStyle,
  headTurn = 0,
  hatClass,
  hatStyle,
  mouthClass,
  legs,
  back,
  front,
}: {
  look: Look
  eyes?: Eyes
  mouth?: Mouth
  hat?: HatShape
  headClass?: string
  headStyle?: CSSProperties
  headTurn?: number
  hatClass?: string
  hatStyle?: CSSProperties
  mouthClass?: string
  legs?: ReactNode
  back?: ReactNode
  front?: ReactNode
}) {
  return (
    <>
      {legs === undefined ? <Legs look={look} /> : legs}
      {back}
      <Tunic look={look} />
      <At x={0} y={-38.5} turn={headTurn}>
        <g className={headClass} style={headStyle ?? motion([0, 11])}>
          <Head
            look={look}
            eyes={eyes}
            mouth={mouth}
            hat={hat}
            hatClass={hatClass}
            hatStyle={hatStyle}
            mouthClass={mouthClass}
          />
        </g>
      </At>
      {front}
    </>
  )
}

export function Mug({ color = RED, froth = true }: { color?: string; froth?: boolean }) {
  return (
    <>
      <path d="M10 2.5q3.5 0 3.5 3.2t-3.5 3.2" stroke={CREAM} strokeWidth="2" fill="none" />
      <path d="M0 0h10v10q0 2-2 2h-6q-2 0-2-2z" fill={color} />
      <path d="M0 5h10" stroke={CREAM} strokeWidth="2.2" />
      {froth && (
        <path d="M-1 .5q-.5-3 2.5-3 1-2.5 3.7-1.5 2.5-1.5 4 .8 2.8.2 1.8 3.7z" fill={CREAM} />
      )}
    </>
  )
}

export function Present({
  x,
  y,
  w,
  h,
  box = GOLD,
  ribbon = PINE,
  bow = true,
}: {
  x: number
  y: number
  w: number
  h: number
  box?: string
  ribbon?: string
  bow?: boolean
}) {
  const mid = x + w / 2
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="1.5" fill={box} />
      <path d={`M${mid} ${y}v${h}M${x} ${y + h / 2}h${w}`} stroke={ribbon} strokeWidth="2.8" />
      {bow && (
        <path
          d={`M${mid} ${y}q-5.5-6.5-7.5-2 1 3.5 7.5 2zM${mid} ${y}q5.5-6.5 7.5-2-1 3.5-7.5 2z`}
          fill={ribbon}
        />
      )}
    </>
  )
}

export function Bauble({ x, y, color, r = 3.6 }: { x: number; y: number; color: string; r?: number }) {
  return (
    <>
      <rect x={x - 1.2} y={y - r - 1.6} width="2.4" height="2.4" rx=".6" fill={GOLD} />
      <circle cx={x} cy={y} r={r} fill={color} />
      <circle cx={x - r * 0.35} cy={y - r * 0.35} r={r * 0.28} fill={CREAM} opacity=".8" />
    </>
  )
}

export function Zed({ x, y, order }: { x: number; y: number; order: number }) {
  return (
    <g
      className={`elf-zed elf-zed${order}`}
      style={motion([x + 2, y + 3])}
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={`M${x} ${y}h5l-5 6h5`} stroke={INK} strokeWidth="3.2" />
      <path d={`M${x} ${y}h5l-5 6h5`} stroke={GOLD} strokeWidth="1.5" />
    </g>
  )
}

export function Note({ x, y, color = CREAM }: { x: number; y: number; color?: string }) {
  return (
    <>
      <path d={`M${x} ${y}v-7l4.5-1.2v6.5`} stroke={color} strokeWidth="1.2" fill="none" />
      <ellipse cx={x - 1.5} cy={y} rx="2" ry="1.5" fill={color} />
      <ellipse cx={x + 3} cy={y - 1.7} rx="2" ry="1.5" fill={color} />
    </>
  )
}

export function Spark({ x, y, r = 3, color = GOLD }: { x: number; y: number; r?: number; color?: string }) {
  const k = r * 0.28
  return (
    <path
      d={`M${x} ${y - r}l${k} ${r - k} ${r - k} ${k} ${k - r} ${k} ${-k} ${r - k} ${-k} ${k - r} ${k - r} ${-k} ${r - k} ${-k}z`}
      fill={color}
    />
  )
}
