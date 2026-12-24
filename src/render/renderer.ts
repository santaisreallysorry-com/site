import { FIELD_H, FIELD_W } from '../game/engine'
import type { Effect, Present, PresentKind, ShiftState, ShiftStats } from '../game/types'
import { createBackground } from './background'
import { CANE_H, CANE_TOKEN, CANE_W } from './cane'
import { drawEmoji, outlinedText, roundRectPath, textWidth, type Ctx } from './draw'
import { itemFor } from './items'
import { CONFETTI, GOLD, lookFor, stageOf, type Look } from './look'
import { createParticles } from './particles'
import { SPRITE_SPAN, caneSprite, clearSprites, presentSprite } from './sprites'

export interface RenderEvents {
  miss(): void
  wrap(progress: number): void
  crit(): void
  stage(stage: number): void
  pop(size: number): void
  energy(): void
  cane(): void
  exhausted(): void
}

export interface Renderer {
  draw(ctx: Ctx, state: ShiftState, stats: ShiftStats, width: number, height: number, dt: number): void
  afterTap(state: ShiftState): void
}

interface Visual {
  id: number
  kind: PresentKind
  size: number
  x: number
  y: number
  wrap: number
  wrapNeeded: number
  stage: number
  squash: number
  pulse: number
  phase: number
  born: number
  look: Look
  item: string
  seen: number
}

const GLOW_DIVISOR = 4
const SLOW_FRAME = 0.026
const SLOW_LIMIT = 90
const MAX_SHAKE = 5
const ZONE_COLOR = '#ffe680'
const EPSILON = 1e-9
const TEXT_SIZE = 16
const TEXT_CANE_HEIGHT = 1.35
const TEXT_CANE_GAP = 0.2

function caneText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  scale: number,
  icons: boolean,
): void {
  const parts = text.split(CANE_TOKEN)
  if (parts.length === 1) {
    outlinedText(ctx, text, x, y, size, fill)
    return
  }
  const height = size * TEXT_CANE_HEIGHT
  const caneWidth = (height * CANE_W) / CANE_H
  const gap = size * TEXT_CANE_GAP
  const widths = parts.map((part) => textWidth(ctx, part, size))
  let total = 0
  for (let i = 0; i < parts.length; i++) {
    total += widths[i]
    if (i > 0) total += caneWidth + (parts[i - 1] ? gap : 0) + (parts[i] ? gap : 0)
  }
  const sprite = icons ? caneSprite(height * scale) : null
  let left = x - total / 2
  for (let i = 0; i < parts.length; i++) {
    if (i > 0) {
      if (parts[i - 1]) left += gap
      if (sprite) ctx.drawImage(sprite, left + (caneWidth - height) / 2, y - height / 2, height, height)
      left += caneWidth
      if (parts[i]) left += gap
    }
    if (parts[i]) outlinedText(ctx, parts[i], left + widths[i] / 2, y, size, fill)
    left += widths[i]
  }
}

export function createRenderer(events: RenderEvents): Renderer {
  const background = createBackground()
  const particles = createParticles()
  const visuals = new Map<number, Visual>()
  const seenEffects = new WeakSet<Effect>()
  const glowA = document.createElement('canvas')
  const glowB = document.createElement('canvas')
  const glowCtxA = glowA.getContext('2d')!
  const glowCtxB = glowB.getContext('2d')!

  let time = 0
  let frameNo = 0
  let lastW = 0
  let lastH = 0
  let scale = 1
  let shake = 0
  let slowFrames = 0
  let lowQuality = false
  let lastCanes = 0
  let lastPopX = FIELD_W / 2
  let lastPopY = FIELD_H / 2
  let overSeen = false
  let order: Visual[] = []

  const quality = () => (lowQuality ? 0.5 : 1)

  const create = (p: Present): Visual => ({
    id: p.id,
    kind: p.kind,
    size: p.size,
    x: p.x,
    y: p.y,
    wrap: p.wrap,
    wrapNeeded: p.wrapNeeded,
    stage: stageOf(p.wrap, p.wrapNeeded),
    squash: 0,
    pulse: 0,
    phase: (p.id * 2.399) % (Math.PI * 2),
    born: time,
    look: lookFor(p.kind, p.id),
    item: itemFor(p.kind, p.id),
    seen: frameNo,
  })

  const fanfare = (v: Visual) => {
    const q = quality()
    const big = v.size / 46
    lastPopX = v.x
    lastPopY = v.y
    particles.confetti(v.x, v.y, Math.round((8 + big * 7) * q), 150 + big * 50, [
      v.look.paper,
      v.look.ribbon,
      ...CONFETTI,
    ])
    particles.sparks(v.x, v.y, Math.round((4 + big * 3) * q), 170 + big * 40, v.kind === 'golden' ? GOLD : '#fff6c9')
    particles.ring(v.x, v.y, v.size * 0.4, v.size * 1.25, v.look.ribbon, 0.38)
    if (v.kind === 'golden') {
      particles.emoji(v.x, v.y, '✨', 4, 18)
      particles.ring(v.x, v.y, v.size * 0.3, v.size * 1.9, GOLD, 0.55)
    }
    if (v.kind === 'cocoa') particles.emoji(v.x, v.y, '☕', 2, 18)
    if (v.kind === 'awkward') particles.emoji(v.x, v.y, '🎉', 3, 20)
    if (v.size >= 78) shake = Math.min(MAX_SHAKE, shake + v.size / 40)
  }

  const sync = (state: ShiftState) => {
    frameNo += 1
    let stageSounds = 0
    for (const p of state.presents) {
      let v = visuals.get(p.id)
      if (!v) {
        v = create(p)
        visuals.set(p.id, v)
      }
      if (p.wrap > v.wrap + EPSILON) {
        v.squash = 1
        particles.sparks(p.x, p.y, 2, 60, '#fff6c9')
      }
      v.wrap = p.wrap
      v.wrapNeeded = p.wrapNeeded
      const stage = stageOf(p.wrap, p.wrapNeeded)
      if (stage > v.stage) {
        v.stage = stage
        v.pulse = 1
        particles.sparks(p.x, p.y - p.size * 0.2, Math.round(3 * quality()), 90, v.look.ribbon)
        if (stageSounds++ < 2) events.stage(stage)
      }
      v.x = p.x
      v.y = p.y
      v.seen = frameNo
    }

    let pops = 0
    for (const v of visuals.values()) {
      if (v.seen === frameNo) continue
      visuals.delete(v.id)
      fanfare(v)
      if (pops++ < 3) events.pop(v.size)
      if (v.kind === 'cocoa') events.energy()
    }

    if (state.canes > lastCanes) {
      events.cane()
      particles.emoji(lastPopX, lastPopY, CANE_TOKEN, 3, 16)
    }
    lastCanes = state.canes

    for (const effect of state.effects) {
      if (seenEffects.has(effect)) continue
      seenEffects.add(effect)
      if (effect.kind === 'crit') {
        events.crit()
        particles.sparks(effect.x, effect.y, Math.round(10 * quality()), 210, GOLD)
      }
    }

    if (state.over && !overSeen) {
      overSeen = true
      events.exhausted()
    }

    order = [...visuals.values()].sort((a, b) => b.size - a.size || a.id - b.id)
  }

  const paintPresents = (ctx: Ctx, glowPass: boolean) => {
    for (const v of order) {
      if (glowPass && v.stage < 3 && v.kind !== 'golden') continue
      const sprite = presentSprite(v.kind, v.size, v.stage, v.look, v.item, scale)
      const side = v.size * SPRITE_SPAN
      const appear = Math.min(1, (time - v.born) / 0.18)
      const grow = (0.4 + 0.6 * appear * (2 - appear)) * (1 + v.pulse * 0.22)
      const tilt = v.kind === 'awkward' ? 0.2 : 0.1
      const angle = Math.sin(time * 1.4 + v.phase) * tilt + v.squash * 0.07 * Math.sin(v.phase * 3)

      if (!glowPass) {
        ctx.fillStyle = 'rgba(0,20,12,0.26)'
        ctx.beginPath()
        ctx.ellipse(v.x, v.y + v.size * 0.52, v.size * 0.46, v.size * 0.12, 0, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.globalAlpha = glowPass ? (v.kind === 'golden' ? 0.75 : 0.3) : 1
      ctx.save()
      ctx.translate(v.x, v.y)
      ctx.rotate(angle)
      ctx.scale(grow * (1 + v.squash * 0.16), grow * (1 - v.squash * 0.13))
      ctx.drawImage(sprite, -side / 2, -side / 2, side, side)
      ctx.restore()
      ctx.globalAlpha = 1

      if (!glowPass) {
        const label = String(Math.max(1, Math.ceil(v.wrapNeeded - v.wrap)))
        const base = Math.min(30, Math.max(13, v.size * 0.34))
        const font = label.length >= 4 ? base * 0.8 : base
        outlinedText(ctx, label, v.x, v.y + (v.stage < 2 ? v.size * 0.4 : v.size * 0.04), font, '#ffffff')
      }
    }
  }

  const paintZone = (ctx: Ctx, state: ShiftState, stats: ShiftStats, glowPass: boolean) => {
    const zone = state.zone
    if (!zone) {
      if (state.over) return
      const pulse = 1 + 0.06 * Math.sin(time * 4)
      const size = stats.zoneSize * pulse
      roundRectPath(ctx, FIELD_W / 2 - size / 2, FIELD_H / 2 - size / 2, size, size, 9)
      ctx.setLineDash([11, 7])
      ctx.lineDashOffset = -time * 46
      ctx.lineWidth = 3
      ctx.strokeStyle = ZONE_COLOR
      ctx.stroke()
      ctx.setLineDash([])
      if (!glowPass) {
        drawEmoji(ctx, '👆', FIELD_W / 2, FIELD_H / 2 - 4, 30)
        outlinedText(ctx, 'Tap to wrap!', FIELD_W / 2, FIELD_H / 2 + size / 2 + 22, 24, '#fff3c4')
      }
      return
    }
    const half = zone.size / 2
    roundRectPath(ctx, zone.x - half, zone.y - half, zone.size, zone.size, 9)
    if (!glowPass) {
      ctx.fillStyle = 'rgba(255,255,255,0.11)'
      ctx.fill()
    }
    ctx.setLineDash([11, 7])
    ctx.lineDashOffset = -time * 46
    ctx.lineWidth = glowPass ? 5 : 3
    ctx.strokeStyle = ZONE_COLOR
    ctx.stroke()
    ctx.setLineDash([])
  }

  const paintFlashes = (ctx: Ctx, state: ShiftState, glowPass: boolean) => {
    for (const effect of state.effects) {
      if (effect.kind !== 'burst' && effect.kind !== 'crit') continue
      const t = Math.min(1, effect.age / effect.ttl)
      const size = effect.size * (1 + 0.22 * t)
      const color = effect.kind === 'crit' ? GOLD : '#ffffff'
      roundRectPath(ctx, effect.x - size / 2, effect.y - size / 2, size, size, 10)
      if (!glowPass) {
        ctx.globalAlpha = 0.24 * (1 - t)
        ctx.fillStyle = color
        ctx.fill()
      }
      ctx.globalAlpha = 1 - t
      ctx.lineWidth = 1 + 5 * (1 - t)
      ctx.strokeStyle = color
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  const paintTexts = (ctx: Ctx, state: ShiftState, glowPass: boolean) => {
    for (const effect of state.effects) {
      if (effect.kind !== 'text') continue
      const t = Math.min(1, effect.age / effect.ttl)
      const y = effect.y - effect.size * 0.3 - 36 * t
      ctx.globalAlpha = 1 - t * t
      caneText(ctx, effect.text, effect.x, y, TEXT_SIZE, '#ffe680', scale, !glowPass)
    }
    ctx.globalAlpha = 1
  }

  const resize = (width: number, height: number) => {
    lastW = width
    lastH = height
    scale = width / FIELD_W
    clearSprites()
    background.resize(width, height, scale)
    glowA.width = Math.max(1, Math.ceil(width / GLOW_DIVISOR))
    glowA.height = Math.max(1, Math.ceil(height / GLOW_DIVISOR))
    glowB.width = Math.max(1, Math.ceil(glowA.width / 2))
    glowB.height = Math.max(1, Math.ceil(glowA.height / 2))
  }

  return {
    afterTap(state) {
      let best = -1
      const alive = new Set<number>()
      for (const p of state.presents) {
        alive.add(p.id)
        const v = visuals.get(p.id)
        if (v && p.wrap > v.wrap + EPSILON) {
          best = Math.max(best, p.wrap / p.wrapNeeded)
          v.squash = 1
          v.wrap = p.wrap
        }
      }
      for (const v of visuals.values()) if (!alive.has(v.id)) best = 1
      if (best < 0) events.miss()
      else events.wrap(Math.min(1, best))
    },

    draw(ctx, state, stats, width, height, dt) {
      if (width !== lastW || height !== lastH) resize(width, height)

      time += dt
      if (dt > SLOW_FRAME) slowFrames += 1
      else slowFrames = Math.max(0, slowFrames - 2)
      if (slowFrames > SLOW_LIMIT) lowQuality = true

      background.update(dt)
      particles.update(dt)
      sync(state)

      const settle = Math.exp(-dt * 12)
      for (const v of order) {
        v.squash *= settle
        v.pulse *= settle
      }
      shake *= Math.exp(-dt * 9)
      const sx = shake > 0.05 ? (Math.random() - 0.5) * 2 * shake : 0
      const sy = shake > 0.05 ? (Math.random() - 0.5) * 2 * shake : 0

      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
      background.drawBase(ctx)
      background.drawSnow(ctx)
      background.drawLights(ctx, time, false)

      ctx.setTransform(scale, 0, 0, scale, sx * scale, sy * scale)
      paintPresents(ctx, false)
      paintZone(ctx, state, stats, false)
      paintFlashes(ctx, state, false)
      particles.draw(ctx, scale, false)
      paintTexts(ctx, state, false)

      if (!lowQuality) {
        const k = scale / GLOW_DIVISOR
        glowCtxA.setTransform(1, 0, 0, 1, 0, 0)
        glowCtxA.clearRect(0, 0, glowA.width, glowA.height)
        glowCtxA.setTransform(k, 0, 0, k, sx * k, sy * k)
        background.drawLights(glowCtxA, time, true)
        paintPresents(glowCtxA, true)
        paintZone(glowCtxA, state, stats, true)
        paintFlashes(glowCtxA, state, true)
        particles.draw(glowCtxA, scale, true)
        paintTexts(glowCtxA, state, true)

        glowCtxB.setTransform(1, 0, 0, 1, 0, 0)
        glowCtxB.clearRect(0, 0, glowB.width, glowB.height)
        glowCtxB.drawImage(glowA, 0, 0, glowB.width, glowB.height)

        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.globalCompositeOperation = 'lighter'
        ctx.imageSmoothingEnabled = true
        ctx.globalAlpha = 0.5
        ctx.drawImage(glowA, 0, 0, width, height)
        ctx.globalAlpha = 0.55
        ctx.drawImage(glowB, 0, 0, width, height)
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'source-over'
      }

      if (state.over) {
        ctx.setTransform(scale, 0, 0, scale, 0, 0)
        ctx.fillStyle = 'rgba(14,6,22,0.64)'
        ctx.fillRect(0, 0, FIELD_W, FIELD_H)
        drawEmoji(ctx, '😴', FIELD_W / 2, FIELD_H / 2 - 52, 56)
        outlinedText(ctx, "You're too exhausted!", FIELD_W / 2, FIELD_H / 2 + 24, 38, '#fff3c4')
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    },
  }
}
