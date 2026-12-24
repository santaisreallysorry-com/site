import { FIELD_H, FIELD_W } from '../game/engine'
import { roundRectPath, type Ctx } from './draw'

const BORDER = 7
const BULB_COLORS = ['#ff4d6d', '#ffd166', '#4cc9f0', '#80ed99', '#f72585', '#ffffff']
const SNOWFLAKES = 42
const LIGHT_Y = 15
const LIGHT_SPAN = 100
const LIGHT_SAG = 9

interface Flake {
  x: number
  y: number
  speed: number
  size: number
  phase: number
}

interface Bulb {
  x: number
  y: number
  color: string
  phase: number
}

export interface Background {
  resize(width: number, height: number, scale: number): void
  update(dt: number): void
  drawBase(ctx: Ctx): void
  drawSnow(ctx: Ctx): void
  drawLights(ctx: Ctx, time: number, emissiveOnly: boolean): void
}

function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function snowflake(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * i) / 3
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    ctx.moveTo(x, y)
    ctx.lineTo(x + cos * r, y + sin * r)
    const bx = x + cos * r * 0.6
    const by = y + sin * r * 0.6
    ctx.moveTo(bx, by)
    ctx.lineTo(bx + Math.cos(angle + 0.8) * r * 0.28, by + Math.sin(angle + 0.8) * r * 0.28)
    ctx.moveTo(bx, by)
    ctx.lineTo(bx + Math.cos(angle - 0.8) * r * 0.28, by + Math.sin(angle - 0.8) * r * 0.28)
  }
  ctx.stroke()
}

function paintBase(ctx: Ctx): void {
  const glow = ctx.createRadialGradient(FIELD_W / 2, FIELD_H * 0.45, 20, FIELD_W / 2, FIELD_H / 2, FIELD_W * 0.62)
  glow.addColorStop(0, '#2bb673')
  glow.addColorStop(0.55, '#178a55')
  glow.addColorStop(1, '#0a5236')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, FIELD_W, FIELD_H)

  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgba(255,255,255,0.055)'
  ctx.beginPath()
  for (let x = -FIELD_H; x < FIELD_W + FIELD_H; x += 44) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x + FIELD_H, FIELD_H)
    ctx.moveTo(x + FIELD_H, 0)
    ctx.lineTo(x, FIELD_H)
  }
  ctx.stroke()

  const random = seeded(2026)
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'
  for (let i = 0; i < 12; i++) {
    snowflake(ctx, 30 + random() * (FIELD_W - 60), 40 + random() * (FIELD_H - 70), 9 + random() * 14)
  }

  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, FIELD_W, FIELD_H)
  ctx.rect(BORDER, BORDER, FIELD_W - BORDER * 2, FIELD_H - BORDER * 2)
  ctx.clip('evenodd')
  ctx.fillStyle = '#fff7f0'
  ctx.fillRect(0, 0, FIELD_W, FIELD_H)
  ctx.strokeStyle = '#e5243b'
  ctx.lineWidth = 7
  ctx.beginPath()
  for (let x = -FIELD_H; x < FIELD_W + FIELD_H; x += 20) {
    ctx.moveTo(x, FIELD_H)
    ctx.lineTo(x + FIELD_H, 0)
  }
  ctx.stroke()
  ctx.restore()

  roundRectPath(ctx, BORDER, BORDER, FIELD_W - BORDER * 2, FIELD_H - BORDER * 2, 6)
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(0,40,24,0.55)'
  ctx.stroke()

  const vignette = ctx.createLinearGradient(0, 0, 0, FIELD_H)
  vignette.addColorStop(0, 'rgba(0,20,12,0.28)')
  vignette.addColorStop(0.25, 'rgba(0,20,12,0)')
  vignette.addColorStop(1, 'rgba(0,20,12,0.18)')
  ctx.fillStyle = vignette
  ctx.fillRect(BORDER, BORDER, FIELD_W - BORDER * 2, FIELD_H - BORDER * 2)
}

function wireY(x: number): number {
  const t = (x % LIGHT_SPAN) / LIGHT_SPAN
  return LIGHT_Y + LIGHT_SAG * 4 * t * (1 - t)
}

export function createBackground(): Background {
  const base = document.createElement('canvas')
  const flakes: Flake[] = []
  const bulbs: Bulb[] = []

  for (let i = 0; i < SNOWFLAKES; i++) {
    flakes.push({
      x: Math.random() * FIELD_W,
      y: Math.random() * FIELD_H,
      speed: 10 + Math.random() * 22,
      size: 0.8 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
    })
  }
  for (let x = 20, i = 0; x < FIELD_W - 10; x += 25, i++) {
    bulbs.push({ x, y: wireY(x) + 5, color: BULB_COLORS[i % BULB_COLORS.length], phase: i * 1.7 })
  }

  return {
    resize(width, height, scale) {
      base.width = width
      base.height = height
      const ctx = base.getContext('2d')!
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      paintBase(ctx)
    },
    update(dt) {
      for (const flake of flakes) {
        flake.y += flake.speed * dt
        flake.phase += dt * 1.3
        flake.x += Math.sin(flake.phase) * 8 * dt
        if (flake.y > FIELD_H + 4) {
          flake.y = -4
          flake.x = Math.random() * FIELD_W
        }
      }
    },
    drawBase(ctx) {
      if (base.width > 0) ctx.drawImage(base, 0, 0, FIELD_W, FIELD_H)
    },
    drawSnow(ctx) {
      ctx.fillStyle = 'rgba(255,255,255,0.6)'
      ctx.beginPath()
      for (const flake of flakes) {
        ctx.moveTo(flake.x + flake.size, flake.y)
        ctx.arc(flake.x, flake.y, flake.size, 0, Math.PI * 2)
      }
      ctx.fill()
    },
    drawLights(ctx, time, emissiveOnly) {
      if (!emissiveOnly) {
        ctx.strokeStyle = 'rgba(8,40,26,0.9)'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        for (let x = 0; x <= FIELD_W; x += 5) {
          if (x === 0) ctx.moveTo(x, wireY(x))
          else ctx.lineTo(x, wireY(x))
        }
        ctx.stroke()
      }
      for (const bulb of bulbs) {
        const glow = 0.55 + 0.45 * Math.sin(time * 2.6 + bulb.phase)
        ctx.globalAlpha = emissiveOnly ? glow : 0.55 + 0.45 * glow
        ctx.fillStyle = bulb.color
        ctx.beginPath()
        ctx.ellipse(bulb.x, bulb.y, emissiveOnly ? 5.5 : 3.2, emissiveOnly ? 6.5 : 4.4, 0, 0, Math.PI * 2)
        ctx.fill()
        if (!emissiveOnly) {
          ctx.globalAlpha = 1
          ctx.fillStyle = 'rgba(8,40,26,0.95)'
          ctx.fillRect(bulb.x - 1.6, bulb.y - 6, 3.2, 2.6)
        }
      }
      ctx.globalAlpha = 1
    },
  }
}
