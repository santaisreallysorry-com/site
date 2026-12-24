import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { UPGRADES, UPGRADE_BY_ID } from '../game/data/upgrades'
import { canBuy, isVisible, levelOf } from '../game/economy'
import { formatNumber } from '../game/format'
import type { Levels, UpgradeId } from '../game/types'
import { useStore } from '../state/store'
import CaneIcon from './CaneIcon'
import NodePanel from './NodePanel'
import './tree.css'

const SPACING = 92
const NODE_HALF = 38
const TAP_SLOP = 8
const EDGE = 60
const MIN_ZOOM = 0.3
const FIT_PAD = 14
const ZOOM_STRIP = 58
const MAX_ZOOM = 1.6
const ZOOM_STEP = 1.25
const MIN_PINCH = 24
const HINT_KEY = 'wrapping-rush-tree-hint'

interface Point {
  x: number
  y: number
}

interface View {
  x: number
  y: number
  k: number
}

interface Size {
  w: number
  h: number
}

interface Gesture {
  pointers: Map<number, Point>
  startX: number
  startY: number
  node: UpgradeId | null
  zoom: number | null
  moved: boolean
}

interface Bought {
  id: UpgradeId
  tick: number
}

type HintState = 'ready' | 'fading' | 'done'

type Dir = 'left' | 'right' | 'up' | 'down'

const ARROWS: { dir: Dir; label: string; dx: number; dy: number; path: string }[] = [
  { dir: 'left', label: 'More nodes to the left', dx: 1, dy: 0, path: 'M1.5 5 L8 1 L8 9 Z' },
  { dir: 'right', label: 'More nodes to the right', dx: -1, dy: 0, path: 'M8.5 5 L2 1 L2 9 Z' },
  { dir: 'up', label: 'More nodes above', dx: 0, dy: 1, path: 'M5 1.5 L9 8 L1 8 Z' },
  { dir: 'down', label: 'More nodes below', dx: 0, dy: -1, path: 'M5 8.5 L9 2 L1 2 Z' },
]

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function clampView(view: View, points: Point[], size: Size): View {
  const k = clamp(view.k, MIN_ZOOM, MAX_ZOOM)
  if (size.w === 0 || size.h === 0 || points.length === 0) {
    return k === view.k ? view : { x: view.x, y: view.y, k }
  }
  const slackX = Math.max(0, size.w / 2 - EDGE * k)
  const slackY = Math.max(0, size.h / 2 - EDGE * k)
  let x = view.x
  let y = view.y
  let best = Infinity
  for (const p of points) {
    const cx = clamp(view.x, -slackX - p.x * k, slackX - p.x * k)
    const cy = clamp(view.y, -slackY - p.y * k, slackY - p.y * k)
    const dist = (cx - view.x) ** 2 + (cy - view.y) ** 2
    if (dist < best) {
      best = dist
      x = cx
      y = cy
    }
  }
  return x === view.x && y === view.y && k === view.k ? view : { x, y, k }
}

function fitView(points: Point[], size: Size): View {
  if (points.length === 0 || size.w === 0 || size.h === 0) return { x: 0, y: 0, k: 1 }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const margin = (NODE_HALF + FIT_PAD) * 2
  const room = Math.max(1, size.w - ZOOM_STRIP)
  const k = clamp(Math.min(room / (maxX - minX + margin), size.h / (maxY - minY + margin), 1), MIN_ZOOM, 1)
  return { x: (-(minX + maxX) / 2) * k - ZOOM_STRIP / 2, y: (-(minY + maxY) / 2) * k, k }
}

function zoomView(view: View, factor: number, at: Point, from: Point = at): View {
  const k = clamp(view.k * factor, MIN_ZOOM, MAX_ZOOM)
  const ratio = k / view.k
  return {
    x: at.x - (from.x - view.x) * ratio,
    y: at.y - (from.y - view.y) * ratio,
    k,
  }
}

function hintSeen(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) !== null
  } catch {
    return false
  }
}

function rememberHint() {
  try {
    localStorage.setItem(HINT_KEY, '1')
  } catch {
    return
  }
}

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function boughtId(prev: Levels, next: Levels): UpgradeId | null {
  for (const def of UPGRADES) {
    if (levelOf(next, def.id) > levelOf(prev, def.id)) return def.id
  }
  return null
}

export default function TreeScreen() {
  const save = useStore((s) => s.save)
  const go = useStore((s) => s.go)
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 })
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  const [smooth, setSmooth] = useState(false)
  const [selected, setSelected] = useState<UpgradeId | null>(null)
  const [hint, setHint] = useState<HintState>(() => (hintSeen() ? 'done' : 'ready'))
  const [touch] = useState(() => navigator.maxTouchPoints > 0)
  const [levels, setLevels] = useState(save.levels)
  const [bought, setBought] = useState<Bought | null>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const wheel = useRef<((e: WheelEvent) => void) | null>(null)
  const fitted = useRef(false)

  if (levels !== save.levels) {
    setLevels(save.levels)
    const id = boughtId(levels, save.levels)
    if (id) setBought({ id, tick: (bought?.tick ?? 0) + 1 })
  }

  const visible = useMemo(
    () => UPGRADES.filter((def) => isVisible(save.levels, def.id)),
    [save.levels],
  )

  const points = useMemo(
    () => visible.map((def) => ({ x: def.x * SPACING, y: def.y * SPACING })),
    [visible],
  )

  const overflowing =
    size.w > 0 &&
    points.some(
      (p) =>
        Math.abs(view.x + p.x * view.k) + NODE_HALF * view.k > size.w / 2 + 1 ||
        Math.abs(view.y + p.y * view.k) + NODE_HALF * view.k > size.h / 2 + 1,
    )
  const hintShown = hint === 'ready' && overflowing

  const off: Record<Dir, boolean> = { left: false, right: false, up: false, down: false }
  if (size.w > 0 && size.h > 0) {
    const reach = NODE_HALF * view.k * 0.5
    for (const p of points) {
      const cx = size.w / 2 + view.x + p.x * view.k
      const cy = size.h / 2 + view.y + p.y * view.k
      if (cx - reach < 0) off.left = true
      if (cx + reach > size.w) off.right = true
      if (cy - reach < 0) off.up = true
      if (cy + reach > size.h) off.down = true
    }
  }

  useLayoutEffect(() => {
    const el = mapRef.current
    if (!el) return
    const measure = () => {
      const next = { w: el.clientWidth, h: el.clientHeight }
      setSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    if (size.w === 0 || size.h === 0) return
    if (!fitted.current) {
      fitted.current = true
      setView(fitView(points, size))
      return
    }
    setView((v) => clampView(v, points, size))
  }, [points, size])

  useEffect(() => {
    wheel.current = (e: WheelEvent) => {
      e.preventDefault()
      const el = mapRef.current
      if (!el || gesture.current) return
      const rect = el.getBoundingClientRect()
      const at = {
        x: e.clientX - rect.left - rect.width / 2,
        y: e.clientY - rect.top - rect.height / 2,
      }
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rect.height : 1
      const delta = clamp(e.deltaY * unit, -240, 240)
      const factor = Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0022))
      if (factor === 1) return
      interacted()
      setSmooth(false)
      setView((v) => clampView(zoomView(v, factor, at), points, size))
    }
  })

  useEffect(() => {
    const el = mapRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => wheel.current?.(e)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  useEffect(() => {
    if (!bought) return
    if (reducedMotion()) return
    const el = layerRef.current?.querySelector<HTMLElement>(`[data-node="${bought.id}"]`)
    el?.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.16)', offset: 0.35 },
        { transform: 'scale(0.97)', offset: 0.7 },
        { transform: 'scale(1)' },
      ],
      { duration: 420, easing: 'ease-out' },
    )
  }, [bought])

  function interacted() {
    if (!hintShown) return
    rememberHint()
    setHint(reducedMotion() ? 'done' : 'fading')
  }

  function nudge(dx: number, dy: number) {
    interacted()
    setSmooth(true)
    setView((v) => clampView({ x: v.x + dx, y: v.y + dy, k: v.k }, points, size))
  }

  function zoomBy(factor: number) {
    interacted()
    setSmooth(true)
    setView((v) => clampView(zoomView(v, factor, { x: 0, y: 0 }), points, size))
  }

  function onPointerDown(e: PointerEvent<HTMLElement>, zoom: number | null = null) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const map = mapRef.current
    const g = gesture.current
    if (!map || (g && g.pointers.size >= 2)) return
    map.setPointerCapture(e.pointerId)
    setSmooth(false)
    const point = { x: e.clientX, y: e.clientY }
    if (g) {
      g.pointers.set(e.pointerId, point)
      g.moved = true
      return
    }
    const hit = (e.target as Element).closest<HTMLElement>('[data-node]')
    gesture.current = {
      pointers: new Map([[e.pointerId, point]]),
      startX: e.clientX,
      startY: e.clientY,
      node: (hit?.dataset.node as UpgradeId | undefined) ?? null,
      zoom,
      moved: false,
    }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    const point = g?.pointers.get(e.pointerId)
    if (!g || !point) return
    const prevX = point.x
    const prevY = point.y
    point.x = e.clientX
    point.y = e.clientY

    if (g.pointers.size === 1) {
      let dx = point.x - prevX
      let dy = point.y - prevY
      if (!g.moved) {
        dx = point.x - g.startX
        dy = point.y - g.startY
        if (Math.hypot(dx, dy) < TAP_SLOP) return
        g.moved = true
      }
      if (dx === 0 && dy === 0) return
      interacted()
      setView((v) => clampView({ x: v.x + dx, y: v.y + dy, k: v.k }, points, size))
      return
    }

    let other: Point | null = null
    for (const [id, p] of g.pointers) {
      if (id !== e.pointerId) other = p
    }
    if (!other) return
    const rect = e.currentTarget.getBoundingClientRect()
    const originX = rect.left + rect.width / 2
    const originY = rect.top + rect.height / 2
    const from = {
      x: (prevX + other.x) / 2 - originX,
      y: (prevY + other.y) / 2 - originY,
    }
    const at = {
      x: (point.x + other.x) / 2 - originX,
      y: (point.y + other.y) / 2 - originY,
    }
    const prevDist = Math.max(MIN_PINCH, Math.hypot(prevX - other.x, prevY - other.y))
    const dist = Math.max(MIN_PINCH, Math.hypot(point.x - other.x, point.y - other.y))
    const factor = dist / prevDist
    interacted()
    setView((v) => clampView(zoomView(v, factor, at, from), points, size))
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || !g.pointers.delete(e.pointerId)) return
    if (g.pointers.size > 0) return
    gesture.current = null
    if (g.moved) return
    if (g.zoom) zoomBy(g.zoom)
    else setSelected(g.node)
  }

  function onPointerLost(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || !g.pointers.delete(e.pointerId)) return
    g.moved = true
    if (g.pointers.size === 0) gesture.current = null
  }

  const mapStyle = {
    '--tree-x': `${Math.round(view.x)}px`,
    '--tree-y': `${Math.round(view.y)}px`,
    '--tree-k': view.k,
  } as CSSProperties

  return (
    <div className="screen tree-screen">
      <div className="tree-top">
        <span aria-label={`${formatNumber(save.cheer)} Cheer`}>⭐ {formatNumber(save.cheer)}</span>
        <span aria-label={`${formatNumber(save.canes)} Candy Canes`}>
          <CaneIcon /> {formatNumber(save.canes)}
        </span>
      </div>
      <div
        ref={mapRef}
        className={`tree-map${smooth ? ' is-smooth' : ''}`}
        style={mapStyle}
        onPointerDown={(e) => onPointerDown(e)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerLost}
        onLostPointerCapture={onPointerLost}
      >
        <div
          ref={layerRef}
          className={`tree-layer${smooth ? ' is-smooth' : ''}`}
          style={{
            transform: `translate(${Math.round(view.x)}px, ${Math.round(view.y)}px) scale(${view.k})`,
          }}
        >
          <svg className="tree-lines" width="1" height="1" aria-hidden="true">
            {visible.map((def) => {
              const parentId = def.requires[0]
              if (!parentId) return null
              const parent = UPGRADE_BY_ID[parentId]
              const owned = levelOf(save.levels, def.id) > 0
              const coords = {
                x1: parent.x * SPACING,
                y1: parent.y * SPACING,
                x2: def.x * SPACING,
                y2: def.y * SPACING,
              }
              return (
                <g key={def.id} data-branch={def.branch} className={owned ? 'is-owned' : undefined}>
                  <line className="tree-line-case" {...coords} />
                  <line className="tree-line" {...coords} />
                  {owned && <line className="tree-line-lights" {...coords} />}
                </g>
              )
            })}
          </svg>
          {visible.map((def) => {
            const level = levelOf(save.levels, def.id)
            const maxed = level >= def.maxLevel
            const locked = def.requires.some((id) => levelOf(save.levels, id) === 0)
            const state = maxed
              ? 'maxed'
              : canBuy(save, def.id)
                ? 'affordable'
                : locked
                  ? 'locked'
                  : 'dim'
            const badge = maxed ? '✓' : state === 'affordable' ? '✦' : locked ? '🔒' : null
            return (
              <button
                key={def.id}
                type="button"
                data-node={def.id}
                data-branch={def.branch}
                className={`tree-node is-${state}${level > 0 ? ' is-owned' : ''}${
                  selected === def.id ? ' is-selected' : ''
                }`}
                style={{ left: def.x * SPACING, top: def.y * SPACING }}
                onClick={(e) => {
                  if (e.detail === 0) setSelected(def.id)
                }}
              >
                <span className="tree-node-name">{def.name}</span>
                <span className="tree-node-level">
                  {level}/{def.maxLevel}
                </span>
                {badge && (
                  <span className="tree-node-tick" aria-hidden="true">
                    {badge}
                  </span>
                )}
                {bought?.id === def.id && (
                  <span key={bought.tick} className="tree-node-burst" aria-hidden="true" />
                )}
              </button>
            )
          })}
        </div>
      </div>
      <div className="tree-overlay">
        {(hintShown || hint === 'fading') && (
          <p
            className={`tree-gesture-hint${hint === 'fading' ? ' is-fading' : ''}${off.up ? ' is-lowered' : ''}`}
            onAnimationEnd={(e) => {
              if (e.animationName === 'tree-hint-out') setHint('done')
            }}
          >
            {touch ? 'Pinch to zoom · drag to move' : 'Scroll to zoom · drag to move'}
          </p>
        )}
        {ARROWS.filter((arrow) => off[arrow.dir]).map((arrow) => (
          <button
            key={arrow.dir}
            type="button"
            className={`tree-arrow tree-arrow-${arrow.dir}`}
            aria-label={arrow.label}
            onClick={() => nudge(arrow.dx * size.w * 0.5, arrow.dy * size.h * 0.5)}
          >
            <span className="tree-arrow-disc" aria-hidden="true">
              <svg viewBox="0 0 10 10">
                <path d={arrow.path} />
              </svg>
            </span>
          </button>
        ))}
        <div className="tree-zoom">
          <button
            type="button"
            className="tree-zoom-btn"
            aria-label="Zoom in"
            aria-disabled={view.k >= MAX_ZOOM}
            onPointerDown={(e) => onPointerDown(e, ZOOM_STEP)}
            onClick={(e) => {
              if (e.detail === 0) zoomBy(ZOOM_STEP)
            }}
          >
            +
          </button>
          <button
            type="button"
            className="tree-zoom-btn"
            aria-label="Zoom out"
            aria-disabled={view.k <= MIN_ZOOM}
            onPointerDown={(e) => onPointerDown(e, 1 / ZOOM_STEP)}
            onClick={(e) => {
              if (e.detail === 0) zoomBy(1 / ZOOM_STEP)
            }}
          >
            −
          </button>
        </div>
      </div>
      {selected ? (
        <NodePanel id={selected} onClose={() => setSelected(null)} />
      ) : (
        <p className="tree-hint">
          Tap a node to see what it does
          <span className="tree-hint-more">
            {touch ? 'Pinch to zoom · drag to move around' : 'Scroll to zoom · click and drag to move around'}
          </span>
        </p>
      )}
      <div className="tree-bottom">
        <button type="button" className="btn btn-primary tree-start" onClick={() => go('shift')}>
          Start Shift
        </button>
      </div>
    </div>
  )
}
