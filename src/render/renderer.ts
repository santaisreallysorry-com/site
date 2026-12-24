import { PRESENTS } from '../game/data/presents'
import { FIELD_H, FIELD_W } from '../game/engine'
import type { Effect, Present, ShiftState, ShiftStats, Zone } from '../game/types'

const FLOOR = '#1b3a2d'
const FLOOR_LINE = 'rgba(255, 255, 255, 0.045)'
const CARDBOARD = '#c8a274'
const PAPER = '#f4efe2'
const GOLD = '#f1c40f'
const GAIN_TEXT = '#ffe27a'
const OUTLINE = 'rgba(0, 0, 0, 0.8)'
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return value < 0 ? 0 : value > 1 ? 1 : value
}

function outlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  fill: string,
): void {
  ctx.font = `800 ${fontSize}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(2.5, fontSize * 0.24)
  ctx.strokeStyle = OUTLINE
  ctx.strokeText(text, x, y)
  ctx.fillStyle = fill
  ctx.fillText(text, x, y)
}

function drawFloor(ctx: CanvasRenderingContext2D, fieldH: number): void {
  ctx.fillStyle = FLOOR
  ctx.fillRect(0, 0, FIELD_W, fieldH)
  ctx.strokeStyle = FLOOR_LINE
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let y = 40; y < fieldH; y += 40) {
    ctx.moveTo(0, y)
    ctx.lineTo(FIELD_W, y)
  }
  for (let x = 40; x < FIELD_W; x += 40) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x, fieldH)
  }
  ctx.stroke()
}

function drawPresent(ctx: CanvasRenderingContext2D, present: Present): void {
  const color = PRESENTS[present.kind].color
  const size = present.size
  const left = present.x - size / 2
  const top = present.y - size / 2
  const radius = Math.min(8, size * 0.18)
  const border = 3
  const fraction = present.wrapNeeded > 0 ? clamp01(present.wrap / present.wrapNeeded) : 1

  ctx.save()
  ctx.beginPath()
  ctx.roundRect(left, top, size, size, radius)
  ctx.clip()
  ctx.fillStyle = CARDBOARD
  ctx.fillRect(left, top, size, size)
  if (fraction > 0) {
    const filled = size * fraction
    ctx.fillStyle = color
    ctx.fillRect(left, top + size - filled, size, filled)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.fillRect(left, top + size - filled, size, 1.5)
  }
  ctx.restore()

  ctx.beginPath()
  ctx.roundRect(
    left + border / 2,
    top + border / 2,
    size - border,
    size - border,
    Math.max(0, radius - border / 2),
  )
  ctx.lineWidth = border
  ctx.strokeStyle = color
  ctx.stroke()

  const remaining = Math.max(0, Math.ceil(present.wrapNeeded - present.wrap))
  const label = String(remaining)
  const fit = label.length >= 3 ? 0.34 : 0.44
  const fontSize = Math.min(26, Math.max(13, size * fit))
  outlinedText(ctx, label, present.x, present.y + 0.5, fontSize, '#ffffff')
}

function drawZone(ctx: CanvasRenderingContext2D, zone: Zone): void {
  const left = zone.x - zone.size / 2
  const top = zone.y - zone.size / 2
  ctx.beginPath()
  ctx.roundRect(left, top, zone.size, zone.size, 6)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.13)'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.stroke()
}

function drawTapHint(ctx: CanvasRenderingContext2D, zoneSize: number, fieldH: number): void {
  const x = FIELD_W / 2
  const y = fieldH / 2
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x - zoneSize / 2, y - zoneSize / 2, zoneSize, zoneSize, 6)
  ctx.setLineDash([7, 6])
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'
  ctx.stroke()
  ctx.restore()
  outlinedText(ctx, 'Tap to wrap!', x, y + zoneSize / 2 + 22, 22, PAPER)
}

function drawEffect(ctx: CanvasRenderingContext2D, effect: Effect): void {
  const progress = effect.ttl > 0 ? clamp01(effect.age / effect.ttl) : 1
  const alpha = 1 - progress
  if (alpha <= 0) return
  ctx.globalAlpha = alpha

  if (effect.kind === 'burst' || effect.kind === 'crit') {
    const crit = effect.kind === 'crit'
    const side = effect.size * (1 + (crit ? 0.14 : 0.06) * progress)
    ctx.beginPath()
    ctx.roundRect(effect.x - side / 2, effect.y - side / 2, side, side, 6)
    ctx.lineWidth = crit ? 5 : 3
    ctx.strokeStyle = crit ? GOLD : PAPER
    ctx.stroke()
  } else if (effect.kind === 'pop') {
    const radius = Math.max(1, effect.size * (0.4 + 0.6 * progress))
    ctx.beginPath()
    ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2)
    ctx.lineWidth = 3
    ctx.strokeStyle = PAPER
    ctx.stroke()
  } else if (effect.text) {
    outlinedText(ctx, effect.text, effect.x, effect.y - 30 * progress, 19, GAIN_TEXT)
  }

  ctx.globalAlpha = 1
}

function drawOver(ctx: CanvasRenderingContext2D, fieldH: number): void {
  ctx.fillStyle = 'rgba(6, 14, 11, 0.66)'
  ctx.fillRect(0, 0, FIELD_W, fieldH)
  outlinedText(ctx, 'Shift over!', FIELD_W / 2, fieldH / 2, 44, PAPER)
}

export function drawShift(
  ctx: CanvasRenderingContext2D,
  state: ShiftState,
  stats: ShiftStats,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0) return
  const scale = width / FIELD_W
  const fieldH = Math.max(FIELD_H, height / scale)

  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.globalAlpha = 1
  ctx.setLineDash([])

  drawFloor(ctx, fieldH)
  const stacked = [...state.presents].sort((a, b) => b.size - a.size || a.id - b.id)
  for (const present of stacked) drawPresent(ctx, present)
  if (state.zone) drawZone(ctx, state.zone)
  else if (!state.over) drawTapHint(ctx, stats.zoneSize, FIELD_H)
  for (const effect of state.effects) drawEffect(ctx, effect)
  if (state.over) drawOver(ctx, FIELD_H)
}
