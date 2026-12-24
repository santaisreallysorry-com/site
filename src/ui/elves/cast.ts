export interface SceneLayout {
  tall: number
  width: number
  bubbleX: number
  bubbleY: number
  minScale: number
}

export interface CastScene {
  id: string
  quips: number
}

export interface CastState {
  scene: string | null
  quip: number
  left: number
  queue: string[]
}

export const MAX_SCALE = 0.97
export const FLOOR_ROOM = 7
export const BUBBLE_ROOM = 26
export const SIDE_ROOM = 8
export const MIN_VISIT_QUIPS = 3
export const MAX_VISIT_QUIPS = 4

export const EMPTY_CAST: CastState = { scene: null, quip: 0, left: 0, queue: [] }

export function sceneScale(layout: SceneLayout, width: number, height: number): number {
  const scale = Math.min(
    MAX_SCALE,
    (height - FLOOR_ROOM) / layout.tall,
    (height - BUBBLE_ROOM) / layout.bubbleY,
    (width - SIDE_ROOM) / layout.width,
  )
  return Number.isFinite(scale) && scale > 0 ? scale : 0
}

export function sceneFits(layout: SceneLayout, width: number, height: number): boolean {
  return sceneScale(layout, width, height) >= layout.minScale
}

function pick(count: number, rng: () => number): number {
  return Math.min(count - 1, Math.max(0, Math.floor(rng() * count)))
}

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = pick(i + 1, rng)
    const held = out[i]
    out[i] = out[j]
    out[j] = held
  }
  return out
}

export function drawScene(
  queue: readonly string[],
  available: readonly string[],
  last: string | null,
  rng: () => number,
): { scene: string | null; queue: string[] } {
  if (available.length === 0) return { scene: null, queue: [] }
  let pending = queue.filter((id) => available.includes(id))
  if (pending.length === 0) pending = shuffle(available, rng)
  if (pending[0] === last && pending.length > 1) {
    const swap = 1 + pick(pending.length - 1, rng)
    pending[0] = pending[swap]
    pending[swap] = last
  }
  return { scene: pending[0], queue: pending.slice(1) }
}

export function stepCast(
  state: CastState,
  scenes: readonly CastScene[],
  rng: () => number,
): CastState {
  if (scenes.length === 0) return EMPTY_CAST
  const current = scenes.find((scene) => scene.id === state.scene)
  if (current && state.left > 1) {
    return { ...state, quip: (state.quip + 1) % Math.max(1, current.quips), left: state.left - 1 }
  }
  const ids = scenes.map((scene) => scene.id)
  const draw = drawScene(state.queue, ids, state.scene, rng)
  const next = scenes.find((scene) => scene.id === draw.scene)
  if (!next) return EMPTY_CAST
  const visits = MIN_VISIT_QUIPS + pick(MAX_VISIT_QUIPS - MIN_VISIT_QUIPS + 1, rng)
  return {
    scene: next.id,
    quip: pick(Math.max(1, next.quips), rng),
    left: visits,
    queue: draw.queue,
  }
}
