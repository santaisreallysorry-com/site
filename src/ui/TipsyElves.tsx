import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { EMPTY_CAST, sceneFits, sceneScale, stepCast, type CastState } from './elves/cast'
import { SCENES, type ElfScene } from './elves/scenes'
import './elves/elves.css'

const TICK_MS = 3400
const FADE_MS = 450
const DEV_POLL_MS = 150
const BUBBLE_EDGE = 3
const BUBBLE_SPAN = 99
const FLOOR_PAD = 4
const BUBBLE_LIFT = 6

type DevWindow = Window & {
  __elfScene?: number | string | null
  __elfTick?: number
  __elfScenes?: { id: string; quips: string[] }[]
}

interface Gone {
  id: string
  quip: number
  serial: number
}

interface View {
  cast: CastState
  serial: number
  gone: Gone | null
}

interface Size {
  w: number
  h: number
}

const EMPTY_VIEW: View = { cast: EMPTY_CAST, serial: 0, gone: null }

function findScene(id: string | null): ElfScene | undefined {
  return SCENES.find((scene) => scene.id === id)
}

function devForced(): string | null {
  if (!import.meta.env.DEV) return null
  const pick = (window as DevWindow).__elfScene
  if (typeof pick === 'number') return SCENES[pick]?.id ?? null
  if (typeof pick === 'string') return findScene(pick)?.id ?? null
  return null
}

function tickMs(): number {
  if (import.meta.env.DEV) {
    const tick = (window as DevWindow).__elfTick
    if (typeof tick === 'number' && tick > 0) return tick
  }
  return TICK_MS
}

const SceneView = memo(function SceneView({
  scene,
  quip,
  size,
  tick,
  leaving,
}: {
  scene: ElfScene
  quip: number
  size: Size
  tick: number
  leaving: boolean
}) {
  const scale = Math.round(sceneScale(scene.layout, size.w, size.h) * 1000) / 1000
  const left = Math.max(
    BUBBLE_EDGE,
    Math.min(FLOOR_PAD + scene.layout.bubbleX * scale, size.w - BUBBLE_SPAN),
  )
  const bottom = BUBBLE_LIFT + scene.layout.bubbleY * scale
  const Art = scene.Art
  return (
    <div
      className={leaving ? 'elf-scene elf-scene-out' : 'elf-scene'}
      style={{ '--u': `${scale}px` } as CSSProperties}
    >
      <div
        className="elf-bubble"
        key={quip}
        style={{ left, bottom, '--tick': `${tick}ms` } as CSSProperties}
      >
        {scene.quips[quip % scene.quips.length]}
      </div>
      <div className="elf-floor">
        <Art />
      </div>
    </div>
  )
})

export default memo(function TipsyElves() {
  const boxRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<View>(EMPTY_VIEW)
  const fitRef = useRef<ElfScene[]>([])
  const [view, setView] = useState<View>(EMPTY_VIEW)
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  const [tick, setTick] = useState(TICK_MS)

  const fitting = useMemo(
    () => SCENES.filter((scene) => sceneFits(scene.layout, size.w, size.h)),
    [size],
  )
  const fitKey = fitting.map((scene) => scene.id).join(' ')
  const active = fitting.length > 0

  const advance = useCallback(() => {
    const before = viewRef.current
    const forced = devForced()
    const pool = forced ? fitRef.current.filter((scene) => scene.id === forced) : fitRef.current
    const cast = stepCast(
      before.cast,
      pool.map((scene) => ({ id: scene.id, quips: scene.quips.length })),
      Math.random,
    )
    const changed = cast.scene !== before.cast.scene
    const after: View = changed
      ? {
          cast,
          serial: before.serial + 1,
          gone: before.cast.scene
            ? { id: before.cast.scene, quip: before.cast.quip, serial: before.serial }
            : null,
        }
      : { ...before, cast }
    viewRef.current = after
    setView(after)
  }, [])

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const measure = () => {
      const w = Math.round(box.clientWidth)
      const h = Math.round(box.clientHeight)
      setSize((old) => (old.w === w && old.h === h ? old : { w, h }))
    }
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    measure()
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    fitRef.current = fitting
    const shown = viewRef.current.cast.scene
    const forced = devForced()
    const wanted = forced ? fitting.some((scene) => scene.id === forced) : fitting.length > 0
    const valid = shown !== null && fitting.some((scene) => scene.id === shown)
    if (valid ? forced !== null && forced !== shown : wanted || shown !== null) advance()
  }, [fitKey, fitting, advance])

  useEffect(() => {
    if (!active) return
    let timer = 0
    const loop = () => {
      const wait = tickMs()
      setTick(wait)
      timer = window.setTimeout(() => {
        advance()
        loop()
      }, wait)
    }
    loop()
    return () => window.clearTimeout(timer)
  }, [active, advance])

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const dev = window as DevWindow
    dev.__elfScenes = SCENES.map((scene) => ({ id: scene.id, quips: scene.quips }))
    let last = devForced()
    const timer = window.setInterval(() => {
      const forced = devForced()
      if (forced === last) return
      last = forced
      if (forced !== viewRef.current.cast.scene) advance()
    }, DEV_POLL_MS)
    return () => window.clearInterval(timer)
  }, [advance])

  const goneSerial = view.gone?.serial
  useEffect(() => {
    if (goneSerial === undefined) return
    const timer = window.setTimeout(() => {
      const now = viewRef.current
      if (now.gone?.serial !== goneSerial) return
      const after = { ...now, gone: null }
      viewRef.current = after
      setView(after)
    }, FADE_MS)
    return () => window.clearTimeout(timer)
  }, [goneSerial])

  const scene = active ? findScene(view.cast.scene) : undefined
  const gone = active && view.gone ? findScene(view.gone.id) : undefined

  return (
    <div
      className={scene ? 'hud-elves' : 'hud-elves hud-elves-empty'}
      aria-hidden="true"
      ref={boxRef}
      data-scene={scene?.id ?? ''}
    >
      {gone && view.gone && (
        <SceneView
          key={`${view.gone.id}:${view.gone.serial}`}
          scene={gone}
          quip={view.gone.quip}
          size={size}
          tick={tick}
          leaving
        />
      )}
      {scene && (
        <SceneView
          key={`${scene.id}:${view.serial}`}
          scene={scene}
          quip={view.cast.quip}
          size={size}
          tick={tick}
          leaving={false}
        />
      )}
    </div>
  )
})
