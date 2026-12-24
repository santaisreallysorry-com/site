import type { PresentKind } from '../game/types'

export const PAPERS = ['#ef233c', '#12b76a', '#3a86ff', '#9b5de5', '#ff5d8f', '#ff9f1c', '#00b4d8', '#70c41a']
export const RIBBONS = ['#ffd166', '#ffffff', '#ef233c', '#12b76a', '#3a86ff']
export const CONFETTI = ['#ef233c', '#12b76a', '#3a86ff', '#ffd166', '#ff5d8f', '#ffffff', '#9b5de5', '#ff9f1c']
export const CARDBOARD = '#c98f55'
export const GOLD = '#ffc300'

export const STAGE_AT = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]
export const MAX_STAGE = 7

export interface Look {
  paper: string
  paperIndex: number
  ribbon: string
  ribbonIndex: number
  pattern: number
}

function mix(id: number, salt: number): number {
  let h = (id + salt * 7919) >>> 0
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0
  return (h ^ (h >>> 16)) >>> 0
}

export function lookFor(kind: PresentKind, id: number): Look {
  if (kind === 'golden') return { paper: GOLD, paperIndex: 100, ribbon: '#fff3b0', ribbonIndex: 100, pattern: 2 }
  if (kind === 'cocoa') return { paper: '#a0522d', paperIndex: 101, ribbon: '#ffe8c2', ribbonIndex: 101, pattern: 0 }
  const paperIndex = mix(id, 1) % PAPERS.length
  let ribbonIndex = mix(id, 2) % RIBBONS.length
  if (RIBBONS[ribbonIndex] === PAPERS[paperIndex]) ribbonIndex = (ribbonIndex + 1) % RIBBONS.length
  return {
    paper: PAPERS[paperIndex],
    paperIndex,
    ribbon: RIBBONS[ribbonIndex],
    ribbonIndex,
    pattern: mix(id, 3) % 4,
  }
}

export function stageOf(wrap: number, wrapNeeded: number): number {
  if (wrap <= 0 || wrapNeeded <= 0) return 0
  const progress = wrap / wrapNeeded
  let stage = 1
  for (const at of STAGE_AT) if (progress >= at) stage += 1
  return stage
}
