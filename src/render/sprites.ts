import type { PresentKind } from '../game/types'
import {
  CANE_BODY,
  CANE_H,
  CANE_OUTLINE,
  CANE_OUTLINE_WIDTH,
  CANE_RED,
  CANE_STRIPES,
  CANE_W,
  CANE_WHITE,
} from './cane'
import { drawEmoji, roundRectPath, starPath, type Ctx } from './draw'
import { CARDBOARD, type Look } from './look'

export const SPRITE_SPAN = 1.7
const MAX_SPRITES = 700

const BOW_LOOPS = new Path2D(
  'M0,0 C-18,-34 -52,-30 -48,-6 C-45,12 -18,10 0,0 Z M0,0 C18,-34 52,-30 48,-6 C45,12 18,10 0,0 Z',
)
const BOW_TAILS = new Path2D('M-4,2 L-24,32 L-9,27 L-2,9 Z M4,2 L24,32 L9,27 L2,9 Z')
const CANE_BODY_PATH = new Path2D(CANE_BODY)
const CANE_STRIPES_PATH = new Path2D(CANE_STRIPES)

const cache = new Map<string, HTMLCanvasElement>()

function canvasOf(side: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  return { canvas, ctx: canvas.getContext('2d')! }
}

export function clearSprites(): void {
  cache.clear()
}

export function emojiSprite(emoji: string, px: number): HTMLCanvasElement {
  const size = Math.max(8, Math.round(px))
  const key = `e|${emoji}|${size}`
  const found = cache.get(key)
  if (found) return found
  if (cache.size > MAX_SPRITES) cache.clear()
  const side = Math.ceil(size * 1.4)
  const { canvas, ctx } = canvasOf(side)
  drawEmoji(ctx, emoji, side / 2, side / 2, size)
  cache.set(key, canvas)
  return canvas
}

export function caneSprite(px: number): HTMLCanvasElement {
  const side = Math.max(8, Math.round(px))
  const key = `c|${side}`
  const found = cache.get(key)
  if (found) return found
  if (cache.size > MAX_SPRITES) cache.clear()
  const { canvas, ctx } = canvasOf(side)
  const k = side / CANE_H
  ctx.translate((side - CANE_W * k) / 2, 0)
  ctx.scale(k, k)
  ctx.fillStyle = CANE_WHITE
  ctx.fill(CANE_BODY_PATH)
  ctx.fillStyle = CANE_RED
  ctx.fill(CANE_STRIPES_PATH)
  ctx.lineWidth = CANE_OUTLINE_WIDTH
  ctx.lineJoin = 'round'
  ctx.strokeStyle = CANE_OUTLINE
  ctx.stroke(CANE_BODY_PATH)
  cache.set(key, canvas)
  return canvas
}

function pattern(ctx: Ctx, kind: number, s: number): void {
  const half = s / 2
  ctx.fillStyle = 'rgba(255,255,255,0.42)'
  ctx.strokeStyle = 'rgba(255,255,255,0.42)'
  if (kind === 0) {
    const step = s * 0.25
    for (let y = -half + step / 2, row = 0; y < half; y += step, row++) {
      for (let x = -half + (row % 2 ? step : step / 2); x < half; x += step) {
        ctx.beginPath()
        ctx.arc(x, y, s * 0.055, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (kind === 1) {
    ctx.lineWidth = s * 0.09
    for (let x = -s * 1.5; x < s * 1.5; x += s * 0.26) {
      ctx.beginPath()
      ctx.moveTo(x, half)
      ctx.lineTo(x + s, -half)
      ctx.stroke()
    }
  } else if (kind === 2) {
    const step = s * 0.3
    for (let y = -half + step / 2, row = 0; y < half; y += step, row++) {
      for (let x = -half + (row % 2 ? step : step / 2); x < half; x += step) {
        starPath(ctx, x, y, s * 0.09, s * 0.035, 4)
        ctx.fill()
      }
    }
  } else {
    ctx.lineWidth = s * 0.06
    ctx.lineJoin = 'round'
    const step = s * 0.2
    for (let y = -half + step * 0.6; y < half; y += step * 1.4) {
      ctx.beginPath()
      for (let x = -half, i = 0; x <= half + step; x += step, i++) {
        const py = y + (i % 2 ? -step * 0.35 : step * 0.35)
        if (i === 0) ctx.moveTo(x, py)
        else ctx.lineTo(x, py)
      }
      ctx.stroke()
    }
  }
}

function ribbon(ctx: Ctx, s: number, color: string, vertical: boolean): void {
  const half = s / 2
  const width = s * 0.17
  ctx.fillStyle = color
  if (vertical) ctx.fillRect(-width / 2, -half, width, s)
  else ctx.fillRect(-half, -width / 2, s, width)
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  if (vertical) ctx.fillRect(-width / 2, -half, width * 0.28, s)
  else ctx.fillRect(-half, -width / 2, s, width * 0.28)
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  if (vertical) ctx.fillRect(width / 2 - width * 0.2, -half, width * 0.2, s)
  else ctx.fillRect(-half, width / 2 - width * 0.2, s, width * 0.2)
}

function bow(ctx: Ctx, s: number, color: string): void {
  const k = s * 0.0078
  ctx.save()
  ctx.translate(0, -s / 2 + s * 0.02)
  ctx.scale(k, k)
  ctx.lineWidth = 3.5
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(0,0,0,0.38)'
  ctx.fillStyle = color
  ctx.fill(BOW_TAILS)
  ctx.stroke(BOW_TAILS)
  ctx.fill(BOW_LOOPS)
  ctx.stroke(BOW_LOOPS)
  ctx.fillStyle = 'rgba(255,255,255,0.3)'
  ctx.fill(BOW_LOOPS)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(0, 0, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function body(ctx: Ctx, s: number, stage: number, look: Look, item: string, kind: PresentKind): void {
  const half = s / 2
  const radius = s * (kind === 'awkward' ? 0.26 : 0.15)
  if (stage === 0) {
    drawEmoji(ctx, item, 0, -s * 0.06, s * 0.86)
    return
  }
  if (stage === 1) {
    roundRectPath(ctx, -half, -half, s, s, radius)
    ctx.fillStyle = 'rgba(214,160,100,0.3)'
    ctx.fill()
    ctx.lineWidth = s * 0.07
    ctx.strokeStyle = '#e0a868'
    ctx.setLineDash([s * 0.16, s * 0.09])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-half, -half + radius)
    ctx.lineTo(-half - s * 0.14, -half - s * 0.12)
    ctx.moveTo(half, -half + radius)
    ctx.lineTo(half + s * 0.14, -half - s * 0.12)
    ctx.stroke()
    drawEmoji(ctx, item, 0, -s * 0.08, s * 0.66)
    return
  }

  const base = stage === 2 ? CARDBOARD : look.paper
  roundRectPath(ctx, -half, -half, s, s, radius)
  ctx.fillStyle = base
  ctx.fill()
  ctx.save()
  ctx.clip()
  if (stage === 2) {
    ctx.fillStyle = 'rgba(255,236,200,0.75)'
    ctx.fillRect(-s * 0.08, -half, s * 0.16, s)
    ctx.strokeStyle = 'rgba(90,55,25,0.45)'
    ctx.lineWidth = s * 0.03
    ctx.beginPath()
    ctx.moveTo(-half, -s * 0.12)
    ctx.lineTo(half, -s * 0.12)
    ctx.stroke()
  }
  if (stage >= 4) pattern(ctx, look.pattern, s)
  const shade = ctx.createLinearGradient(-half, -half, half, half)
  shade.addColorStop(0, 'rgba(255,255,255,0.28)')
  shade.addColorStop(0.5, 'rgba(255,255,255,0)')
  shade.addColorStop(1, 'rgba(0,0,0,0.26)')
  ctx.fillStyle = shade
  ctx.fillRect(-half, -half, s, s)
  if (stage >= 5) ribbon(ctx, s, look.ribbon, true)
  if (stage >= 6) ribbon(ctx, s, look.ribbon, false)
  ctx.restore()
  roundRectPath(ctx, -half, -half, s, s, radius)
  ctx.lineWidth = s * 0.045
  ctx.strokeStyle = 'rgba(30,12,20,0.45)'
  ctx.stroke()
  if (stage >= 7) bow(ctx, s, look.ribbon)

  const tx = -half + s * 0.13
  const ty = half - s * 0.13
  ctx.beginPath()
  ctx.arc(tx, ty, s * 0.2, 0, Math.PI * 2)
  ctx.fillStyle = '#fffaf0'
  ctx.fill()
  ctx.lineWidth = s * 0.03
  ctx.strokeStyle = 'rgba(30,12,20,0.5)'
  ctx.stroke()
  drawEmoji(ctx, item, tx, ty, s * 0.27)
}

export function presentSprite(
  kind: PresentKind,
  size: number,
  stage: number,
  look: Look,
  item: string,
  scale: number,
): HTMLCanvasElement {
  const px = Math.max(8, Math.round(size * scale))
  const bare = stage <= 1
  const key = `p|${kind}|${px}|${stage}|${item}|${bare ? '' : `${look.paperIndex}|${look.ribbonIndex}|${look.pattern}`}`
  const found = cache.get(key)
  if (found) return found
  if (cache.size > MAX_SPRITES) cache.clear()
  const side = Math.ceil(px * SPRITE_SPAN)
  const { canvas, ctx } = canvasOf(side)
  ctx.translate(side / 2, side / 2)
  ctx.scale(px / size, px / size)
  body(ctx, size, stage, look, item, kind)
  cache.set(key, canvas)
  return canvas
}
