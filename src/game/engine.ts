import type { Rng } from './rng'
import type { Effect, Present, PresentKind, Shift, ShiftState, ShiftStats, Zone } from './types'
import { PRESENTS } from './data/presents'

export const FIELD_W = 600
export const FIELD_H = 340
export const MAX_PRESENTS = 60

const MAX_DT = 0.1
const MIN_INTERVAL = 0.02
const MIN_SPEED = 8
const MAX_SPEED = 20
const MAX_SPEED_BOOST = 3
const BURST_TTL = 0.25
const POP_TTL = 0.35
const TEXT_TTL = 0.8
const KINDS = Object.keys(PRESENTS) as PresentKind[]

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const overlaps = (p: Present, x: number, y: number, size: number) => {
  const reach = (p.size + size) / 2
  return Math.abs(p.x - x) < reach && Math.abs(p.y - y) < reach
}

export function createShift(stats: ShiftStats, rng: Rng): Shift {
  const state: ShiftState = {
    time: 0,
    energy: stats.maxEnergy,
    maxEnergy: stats.maxEnergy,
    rush: 1,
    chaos: 1,
    presents: [],
    zone: null,
    cheer: 0,
    canes: 0,
    wrapped: 0,
    over: false,
    started: false,
    secondWindUsed: false,
    effects: [],
  }

  const helperCount = Math.max(0, Math.floor(stats.helperCount) || 0)
  const helperInterval = Math.max(stats.helperInterval, MIN_INTERVAL)
  const spawnInterval = Math.max(stats.spawnInterval, MIN_INTERVAL)
  const rushSeconds = stats.rushSeconds > 0 ? stats.rushSeconds : Infinity
  const chaosRamp = stats.chaosRamp > 0 ? stats.chaosRamp : 0
  const drainExponent = stats.drainExponent > 0 ? stats.drainExponent : 1
  const helperTimers = Array.from({ length: helperCount }, (_, i) => (i / helperCount) * helperInterval)
  let spawnTimer = 0
  let nextId = 1

  const addEffect = (kind: Effect['kind'], x: number, y: number, size: number, ttl: number, text = '') => {
    state.effects.push({ kind, x, y, size, text, age: 0, ttl })
  }

  const pickKind = (): PresentKind => {
    let total = 0
    for (const kind of KINDS) total += Math.max(0, stats.kindWeights[kind] || 0)
    if (!(total > 0)) return 'small'
    let roll = rng() * total
    for (const kind of KINDS) {
      const weight = Math.max(0, stats.kindWeights[kind] || 0)
      if (weight <= 0) continue
      if (roll < weight) return kind
      roll -= weight
    }
    return 'small'
  }

  const floorLimit = () => Math.min(MAX_PRESENTS, Math.round(stats.fieldCap * Math.sqrt(state.chaos)))

  const spawn = (value: number) => {
    const def = PRESENTS[pickKind()]
    const half = def.size / 2
    const x = half + rng() * (FIELD_W - def.size)
    const y = half + rng() * (FIELD_H - def.size)
    const angle = rng() * Math.PI * 2
    const speed = (MIN_SPEED + rng() * (MAX_SPEED - MIN_SPEED)) * Math.min(MAX_SPEED_BOOST, state.chaos)
    state.presents.push({
      id: nextId++,
      kind: def.kind,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: def.size,
      wrapNeeded: Math.round(def.wrapNeeded * value),
      wrap: 0,
      value,
    })
  }

  const pop = (popped: Present) => {
    const def = PRESENTS[popped.kind]
    const parts: string[] = []
    if (def.cheer > 0) {
      const bulk = 1 + Math.min(stats.bulkCap, stats.bulkPerPresent * state.wrapped)
      const gain = Math.max(1, Math.round(def.cheer * popped.value * stats.cheerMult * bulk))
      state.cheer += gain
      parts.push(`+${gain}`)
    }
    state.wrapped += 1
    state.energy = Math.min(stats.maxEnergy, state.energy + def.energy + stats.energyOnWrap)
    if (def.energy > 0) parts.push(`+${def.energy}⚡`)
    if (rng() < stats.caneChance) {
      state.canes += 1
      parts.push('+1🍬')
    }
    addEffect('pop', popped.x, popped.y, popped.size, POP_TTL)
    if (parts.length > 0) addEffect('text', popped.x, popped.y, popped.size, TEXT_TTL, parts.join(' '))
    if (stats.ribbonFraction > 0) {
      const amount = popped.wrapNeeded * stats.ribbonFraction
      for (const other of state.presents) {
        if (Math.hypot(other.x - popped.x, other.y - popped.y) <= stats.ribbonRadius) other.wrap += amount
      }
    }
  }

  const resolvePops = () => {
    for (;;) {
      const index = state.presents.findIndex((p) => p.wrap >= p.wrapNeeded)
      if (index < 0) return
      const [popped] = state.presents.splice(index, 1)
      pop(popped)
    }
  }

  const checkEnd = () => {
    if (state.energy > 0) return
    if (stats.secondWindFraction > 0 && !state.secondWindUsed) {
      state.secondWindUsed = true
      state.energy = clamp(stats.maxEnergy * stats.secondWindFraction, 0, stats.maxEnergy)
      if (state.energy > 0) return
    }
    state.energy = 0
    state.over = true
  }

  const move = (p: Present, dt: number) => {
    const half = p.size / 2
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.x < half) {
      p.x = half
      p.vx = Math.abs(p.vx)
    } else if (p.x > FIELD_W - half) {
      p.x = FIELD_W - half
      p.vx = -Math.abs(p.vx)
    }
    if (p.y < half) {
      p.y = half
      p.vy = Math.abs(p.vy)
    } else if (p.y > FIELD_H - half) {
      p.y = FIELD_H - half
      p.vy = -Math.abs(p.vy)
    }
  }

  const tap = (rawX: number, rawY: number) => {
    if (state.over) return
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) return
    state.started = true
    const previous = state.zone
    const zone: Zone = { x: clamp(rawX, 0, FIELD_W), y: clamp(rawY, 0, FIELD_H), size: stats.zoneSize }
    state.energy -= stats.tapCost
    state.zone = zone
    const crit = rng() < stats.critChance
    const hits = rng() < stats.doubleChance ? 2 : 1
    const power = stats.wrapPower * (crit ? stats.critMult : 1) * hits
    const spillSize = zone.size + stats.spillMargin * 2
    for (const p of state.presents) {
      if (overlaps(p, zone.x, zone.y, zone.size)) p.wrap += power
      else if (stats.spillFraction > 0 && overlaps(p, zone.x, zone.y, spillSize)) p.wrap += power * stats.spillFraction
      if (stats.echoFraction > 0 && previous && overlaps(p, previous.x, previous.y, previous.size)) {
        p.wrap += stats.wrapPower * stats.echoFraction
      }
    }
    addEffect(crit ? 'crit' : 'burst', zone.x, zone.y, zone.size, BURST_TTL)
    resolvePops()
    checkEnd()
  }

  const step = (rawDt: number) => {
    if (state.over) return
    if (!(rawDt > 0)) return
    const dt = Math.min(rawDt, MAX_DT)
    if (!state.started) {
      for (const p of state.presents) move(p, dt)
      return
    }
    state.time += dt
    state.rush = 1 + state.time / rushSeconds
    state.chaos = 1 + (state.rush - 1) * chaosRamp
    state.energy -= stats.drainPerSec * state.rush ** drainExponent * dt
    for (const p of state.presents) move(p, dt)
    const interval = Math.max(spawnInterval / state.chaos, MIN_INTERVAL)
    const cap = floorLimit()
    spawnTimer += dt
    while (spawnTimer >= interval) {
      spawnTimer -= interval
      if (state.presents.length < cap) spawn(state.rush)
    }
    for (let i = 0; i < helperTimers.length; i++) {
      helperTimers[i] += dt
      while (helperTimers[i] >= helperInterval) {
        helperTimers[i] -= helperInterval
        if (state.presents.length === 0) continue
        const index = Math.min(state.presents.length - 1, Math.floor(rng() * state.presents.length))
        state.presents[index].wrap += stats.wrapPower * stats.helperPowerFraction
      }
    }
    resolvePops()
    for (const effect of state.effects) effect.age += dt
    state.effects = state.effects.filter((effect) => effect.age < effect.ttl)
    checkEnd()
  }

  const initial = Math.min(floorLimit(), 3 + stats.startPresents)
  for (let i = 0; i < initial; i++) spawn(1)

  return { state, step, tap }
}
