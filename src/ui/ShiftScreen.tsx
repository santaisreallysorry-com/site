import { useEffect, useRef, useState } from 'react'
import { createShift, FIELD_H, FIELD_W } from '../game/engine'
import { mulberry32 } from '../game/rng'
import { computeStats } from '../game/stats'
import { sfx } from '../audio/sfx'
import type { Shift, ShiftState } from '../game/types'
import { createRenderer } from '../render/renderer'
import { useStore } from '../state/store'
import Hud, { type HudData } from './Hud'
import { useNeedsRotate } from './useNeedsRotate'
import './shift.css'

const HUD_INTERVAL = 0.1
const END_DELAY_MS = 1200
const MAX_PIXEL_RATIO = 2
const MAX_FRAME_SECONDS = 0.1
const TAP_WINDOW_MS = 2000

type DevWindow = Window & { __shift?: Shift; __speed?: number }

function devSpeed(): number {
  if (!import.meta.env.DEV) return 1
  const speed = (window as DevWindow).__speed
  return typeof speed === 'number' && speed > 0 ? speed : 1
}

const EMPTY_HUD: HudData = {
  energy: 1,
  maxEnergy: 1,
  rush: 1,
  cheer: 0,
  canes: 0,
  wrapped: 0,
  wrappedTotal: 0,
  cheerTotal: 0,
  taps: 0,
  tapRate: 0,
}

function snapshot(
  state: ShiftState,
  wrappedBefore: number,
  cheerBefore: number,
  taps: number,
  tapRate: number,
): HudData {
  return {
    energy: state.energy,
    maxEnergy: state.maxEnergy,
    rush: state.rush,
    cheer: state.cheer,
    canes: state.canes,
    wrapped: state.wrapped,
    wrappedTotal: wrappedBefore + state.wrapped,
    cheerTotal: cheerBefore + state.cheer,
    taps,
    tapRate,
  }
}

export default function ShiftScreen() {
  const fieldRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const shiftRef = useRef<Shift | null>(null)
  const frameRef = useRef(0)
  const pausedRef = useRef(false)
  const [hud, setHud] = useState<HudData>(() => ({
    ...EMPTY_HUD,
    wrappedTotal: useStore.getState().save.stats.wrapped,
    cheerTotal: useStore.getState().save.stats.cheerEarned,
  }))
  const needsRotate = useNeedsRotate()

  useEffect(() => {
    pausedRef.current = needsRotate
  }, [needsRotate])

  useEffect(() => {
    const field = fieldRef.current
    const canvas = canvasRef.current
    if (!field || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const save = useStore.getState().save
    const stats = computeStats(save.levels)
    const wrappedBefore = save.stats.wrapped
    const cheerBefore = save.stats.cheerEarned
    const shift = createShift(stats, mulberry32(Date.now()))
    shiftRef.current = shift
    if (import.meta.env.DEV) (window as DevWindow).__shift = shift
    setHud(snapshot(shift.state, wrappedBefore, cheerBefore, 0, 0))

    let ending = false
    let endTimer: number | undefined
    let lastTime: number | undefined
    let hudClock = 0
    let taps = 0
    const tapTimes: number[] = []

    const updateHud = () => {
      const cutoff = performance.now() - TAP_WINDOW_MS
      while (tapTimes.length > 0 && tapTimes[0] < cutoff) tapTimes.shift()
      setHud(snapshot(shift.state, wrappedBefore, cheerBefore, taps, tapTimes.length / (TAP_WINDOW_MS / 1000)))
    }

    const renderer = createRenderer({
      miss: () => sfx.miss(),
      wrap: (progress) => sfx.wrap(progress),
      crit: () => sfx.crit(),
      stage: (stage) => sfx.stage(stage),
      pop: (size) => sfx.pop(size),
      energy: () => sfx.energy(),
      cane: () => sfx.cane(),
      exhausted: () => sfx.exhausted(),
    })

    const draw = (dt: number) => {
      renderer.draw(ctx, shift.state, stats, canvas.width, canvas.height, dt)
    }

    const resize = () => {
      const availableW = field.clientWidth
      const availableH = field.clientHeight
      if (availableW <= 0 || availableH <= 0) return
      const scale = Math.min(availableW / FIELD_W, availableH / FIELD_H)
      const cssW = Math.max(1, Math.floor(FIELD_W * scale))
      const cssH = Math.max(1, Math.floor(FIELD_H * scale))
      const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1)
      const pixelW = Math.max(1, Math.round(cssW * ratio))
      const pixelH = Math.max(1, Math.round(cssH * ratio))
      canvas.style.width = `${cssW}px`
      canvas.style.height = `${cssH}px`
      if (canvas.width !== pixelW || canvas.height !== pixelH) {
        canvas.width = pixelW
        canvas.height = pixelH
      }
      draw(0)
    }

    const beginEnding = () => {
      ending = true
      updateHud()
      endTimer = window.setTimeout(() => {
        endTimer = undefined
        const state = shift.state
        useStore.getState().finishShift({
          cheer: state.cheer,
          canes: state.canes,
          wrapped: state.wrapped,
          seconds: state.time,
        })
      }, END_DELAY_MS)
    }

    const frame = (now: number) => {
      frameRef.current = requestAnimationFrame(frame)
      const elapsed = lastTime === undefined ? 0 : Math.max(0, (now - lastTime) / 1000)
      lastTime = now
      if (!pausedRef.current) {
        let remaining = Math.min(MAX_FRAME_SECONDS, elapsed) * devSpeed()
        while (remaining > 0 && !shift.state.over) {
          const dt = Math.min(MAX_FRAME_SECONDS, remaining)
          shift.step(dt)
          remaining -= dt
        }
      }
      draw(Math.min(MAX_FRAME_SECONDS, elapsed))
      if (ending) return
      if (shift.state.over) {
        beginEnding()
        return
      }
      hudClock += elapsed
      if (hudClock >= HUD_INTERVAL) {
        hudClock = 0
        updateHud()
      }
    }

    const onPointerDown = (event: PointerEvent) => {
      event.preventDefault()
      if (event.pointerType === 'mouse' && event.button !== 0) return
      if (shift.state.over) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const x = ((event.clientX - rect.left) / rect.width) * FIELD_W
      const y = ((event.clientY - rect.top) / rect.height) * FIELD_H
      shift.tap(x, y)
      taps += 1
      tapTimes.push(performance.now())
      renderer.afterTap(shift.state)
    }

    const onContextMenu = (event: Event) => {
      event.preventDefault()
    }

    const observer = new ResizeObserver(resize)
    observer.observe(field)
    resize()
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('contextmenu', onContextMenu)
    frameRef.current = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(frameRef.current)
      if (endTimer !== undefined) window.clearTimeout(endTimer)
      observer.disconnect()
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('contextmenu', onContextMenu)
      if (shiftRef.current === shift) shiftRef.current = null
    }
  }, [])

  return (
    <div className="screen shift-screen">
      <Hud data={hud} />
      <div className="shift-field" ref={fieldRef}>
        <canvas className="shift-canvas" ref={canvasRef} />
      </div>
    </div>
  )
}
