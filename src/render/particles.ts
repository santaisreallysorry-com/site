import { CANE_TOKEN } from './cane'
import { starPath, type Ctx } from './draw'
import { CONFETTI } from './look'
import { caneSprite, emojiSprite } from './sprites'

const MAX_PARTICLES = 520
const CANE_SCALE = 1.3

type Shape = 'confetti' | 'spark' | 'ring' | 'emoji'

interface Particle {
  shape: Shape
  x: number
  y: number
  vx: number
  vy: number
  gravity: number
  drag: number
  rot: number
  spin: number
  size: number
  grow: number
  color: string
  emoji: string
  age: number
  ttl: number
}

export interface Particles {
  count(): number
  confetti(x: number, y: number, amount: number, power: number, colors?: string[]): void
  sparks(x: number, y: number, amount: number, power: number, color: string): void
  ring(x: number, y: number, from: number, to: number, color: string, ttl?: number): void
  emoji(x: number, y: number, emoji: string, amount: number, size: number): void
  update(dt: number): void
  draw(ctx: Ctx, scale: number, emissiveOnly: boolean): void
}

export function createParticles(): Particles {
  const list: Particle[] = []

  const add = (p: Particle) => {
    if (list.length < MAX_PARTICLES) list.push(p)
  }

  const blank = (shape: Shape, x: number, y: number): Particle => ({
    shape,
    x,
    y,
    vx: 0,
    vy: 0,
    gravity: 0,
    drag: 0,
    rot: 0,
    spin: 0,
    size: 4,
    grow: 0,
    color: '#fff',
    emoji: '',
    age: 0,
    ttl: 1,
  })

  return {
    count: () => list.length,
    confetti(x, y, amount, power, colors = CONFETTI) {
      for (let i = 0; i < amount; i++) {
        const angle = Math.random() * Math.PI * 2
        const speed = power * (0.35 + Math.random() * 0.9)
        const p = blank('confetti', x, y)
        p.vx = Math.cos(angle) * speed
        p.vy = Math.sin(angle) * speed - power * 0.45
        p.gravity = 320
        p.drag = 1.6
        p.rot = Math.random() * Math.PI
        p.spin = (Math.random() - 0.5) * 18
        p.size = 3 + Math.random() * 4
        p.color = colors[(Math.random() * colors.length) | 0]
        p.ttl = 0.7 + Math.random() * 0.7
        add(p)
      }
    },
    sparks(x, y, amount, power, color) {
      for (let i = 0; i < amount; i++) {
        const angle = Math.random() * Math.PI * 2
        const speed = power * (0.5 + Math.random())
        const p = blank('spark', x, y)
        p.vx = Math.cos(angle) * speed
        p.vy = Math.sin(angle) * speed
        p.drag = 3.5
        p.size = 2.5 + Math.random() * 3.5
        p.rot = Math.random() * Math.PI
        p.spin = (Math.random() - 0.5) * 8
        p.color = color
        p.ttl = 0.3 + Math.random() * 0.4
        add(p)
      }
    },
    ring(x, y, from, to, color, ttl = 0.4) {
      const p = blank('ring', x, y)
      p.size = from
      p.grow = (to - from) / ttl
      p.color = color
      p.ttl = ttl
      add(p)
    },
    emoji(x, y, emoji, amount, size) {
      for (let i = 0; i < amount; i++) {
        const p = blank('emoji', x, y)
        p.vx = (Math.random() - 0.5) * 140
        p.vy = -60 - Math.random() * 120
        p.gravity = 160
        p.drag = 1.2
        p.rot = (Math.random() - 0.5) * 0.6
        p.spin = (Math.random() - 0.5) * 4
        p.size = size * (0.8 + Math.random() * 0.5)
        p.emoji = emoji
        p.ttl = 0.8 + Math.random() * 0.5
        add(p)
      }
    },
    update(dt) {
      let kept = 0
      for (const p of list) {
        p.age += dt
        if (p.age >= p.ttl) continue
        const slow = Math.exp(-p.drag * dt)
        p.vx *= slow
        p.vy = p.vy * slow + p.gravity * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.spin * dt
        p.size += p.grow * dt
        list[kept++] = p
      }
      list.length = kept
    },
    draw(ctx, scale, emissiveOnly) {
      for (const p of list) {
        const fade = 1 - p.age / p.ttl
        if (p.shape === 'ring') {
          ctx.globalAlpha = fade
          ctx.strokeStyle = p.color
          ctx.lineWidth = 2 + 4 * fade
          ctx.beginPath()
          ctx.arc(p.x, p.y, Math.max(1, p.size), 0, Math.PI * 2)
          ctx.stroke()
          continue
        }
        if (p.shape === 'emoji') {
          if (emissiveOnly) continue
          const sprite =
            p.emoji === CANE_TOKEN
              ? caneSprite(p.size * CANE_SCALE * scale)
              : emojiSprite(p.emoji, p.size * scale)
          const side = (sprite.width / scale) * 1
          ctx.globalAlpha = Math.min(1, fade * 2)
          ctx.save()
          ctx.translate(p.x, p.y)
          ctx.rotate(p.rot)
          ctx.drawImage(sprite, -side / 2, -side / 2, side, side)
          ctx.restore()
          continue
        }
        ctx.globalAlpha = Math.min(1, fade * 1.8)
        ctx.fillStyle = p.color
        if (p.shape === 'confetti') {
          const cos = Math.cos(p.rot)
          const sin = Math.sin(p.rot)
          const w = p.size
          const h = p.size * 0.55 * Math.abs(Math.cos(p.rot * 1.7)) + 0.6
          ctx.beginPath()
          ctx.moveTo(p.x - cos * w + sin * h, p.y - sin * w - cos * h)
          ctx.lineTo(p.x + cos * w + sin * h, p.y + sin * w - cos * h)
          ctx.lineTo(p.x + cos * w - sin * h, p.y + sin * w + cos * h)
          ctx.lineTo(p.x - cos * w - sin * h, p.y - sin * w + cos * h)
          ctx.closePath()
          ctx.fill()
        } else {
          starPath(ctx, p.x, p.y, p.size * (0.6 + fade), p.size * 0.28, 4)
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1
    },
  }
}
