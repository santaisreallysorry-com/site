import type { PresentKind } from '../game/types'

export const ITEMS: Record<PresentKind, string[]> = {
  small: ['🧦', '🕯️', '📚', '🧸', '🍫', '🧤', '🎧', '🧩', '🪀', '🧣', '🎲', '🖍️'],
  medium: ['🎮', '👟', '🎸', '🧥', '🪁', '⚽', '📷', '🥾', '🏀', '🎺'],
  large: ['🚲', '🛹', '🎹', '🛷', '📺', '🧳', '🪑', '🛴'],
  golden: ['💎', '👑', '🏆', '⌚', '💍'],
  cocoa: ['☕', '🍪', '🥛', '🫖'],
  awkward: ['🛶', '🎻', '🦖', '🪜', '🚜', '🛋️', '🎷', '🦒'],
}

export function itemFor(kind: PresentKind, id: number): string {
  const list = ITEMS[kind]
  return list[id % list.length]
}
