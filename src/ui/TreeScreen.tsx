import { useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { UPGRADES, UPGRADE_BY_ID } from '../game/data/upgrades'
import { canBuy, isVisible, levelOf } from '../game/economy'
import { formatNumber } from '../game/format'
import type { UpgradeId } from '../game/types'
import { useStore } from '../state/store'
import NodePanel from './NodePanel'
import './tree.css'

const SPACING = 92
const TAP_SLOP = 8
const EDGE = 60

interface Drag {
  pointerId: number
  startX: number
  startY: number
  panX: number
  panY: number
  node: UpgradeId | null
  moved: boolean
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export default function TreeScreen() {
  const save = useStore((s) => s.save)
  const go = useStore((s) => s.go)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [selected, setSelected] = useState<UpgradeId | null>(null)
  const drag = useRef<Drag | null>(null)

  const visible = useMemo(
    () => UPGRADES.filter((def) => isVisible(save.levels, def.id)),
    [save.levels],
  )

  const bounds = useMemo(() => {
    const xs = visible.map((def) => def.x * SPACING)
    const ys = visible.map((def) => def.y * SPACING)
    return {
      minX: Math.min(0, ...xs),
      maxX: Math.max(0, ...xs),
      minY: Math.min(0, ...ys),
      maxY: Math.max(0, ...ys),
    }
  }, [visible])

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (drag.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const hit = (e.target as Element).closest<HTMLElement>('[data-node]')
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      node: (hit?.dataset.node as UpgradeId | undefined) ?? null,
      moved: false,
    }
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.moved && Math.hypot(dx, dy) < TAP_SLOP) return
    d.moved = true
    const slackX = Math.max(0, e.currentTarget.clientWidth / 2 - EDGE)
    const slackY = Math.max(0, e.currentTarget.clientHeight / 2 - EDGE)
    setPan({
      x: clamp(d.panX + dx, -bounds.maxX - slackX, -bounds.minX + slackX),
      y: clamp(d.panY + dy, -bounds.maxY - slackY, -bounds.minY + slackY),
    })
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    drag.current = null
    if (!d.moved) setSelected(d.node)
  }

  function onPointerLost(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId === e.pointerId) drag.current = null
  }

  return (
    <div className="screen tree-screen">
      <div className="tree-top">
        <span aria-label={`${formatNumber(save.cheer)} Cheer`}>⭐ {formatNumber(save.cheer)}</span>
        <span aria-label={`${formatNumber(save.canes)} Candy Canes`}>
          🍬 {formatNumber(save.canes)}
        </span>
      </div>
      <div className="tree-body">
        <div
          className="tree-map"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerLost}
          onLostPointerCapture={onPointerLost}
        >
          <div className="tree-layer" style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}>
            <svg className="tree-lines" width="1" height="1" aria-hidden="true">
              {visible.map((def) => {
                const parentId = def.requires[0]
                if (!parentId) return null
                const parent = UPGRADE_BY_ID[parentId]
                return (
                  <line
                    key={def.id}
                    data-branch={def.branch}
                    className={levelOf(save.levels, def.id) > 0 ? 'is-owned' : undefined}
                    x1={parent.x * SPACING}
                    y1={parent.y * SPACING}
                    x2={def.x * SPACING}
                    y2={def.y * SPACING}
                  />
                )
              })}
            </svg>
            {visible.map((def) => {
              const level = levelOf(save.levels, def.id)
              const maxed = level >= def.maxLevel
              const locked = def.requires.some((id) => levelOf(save.levels, id) === 0)
              const state = maxed
                ? 'maxed'
                : canBuy(save, def.id)
                  ? 'affordable'
                  : locked
                    ? 'locked'
                    : 'dim'
              return (
                <button
                  key={def.id}
                  type="button"
                  data-node={def.id}
                  data-branch={def.branch}
                  className={`tree-node is-${state}${selected === def.id ? ' is-selected' : ''}`}
                  style={{ left: def.x * SPACING, top: def.y * SPACING }}
                  onClick={(e) => {
                    if (e.detail === 0) setSelected(def.id)
                  }}
                >
                  <span className="tree-node-name">{def.name}</span>
                  <span className="tree-node-level">
                    {level}/{def.maxLevel}
                  </span>
                  {maxed && (
                    <span className="tree-node-tick" aria-hidden="true">
                      ✓
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
        {selected && <NodePanel id={selected} onClose={() => setSelected(null)} />}
      </div>
      <div className="tree-bottom">
        <button type="button" className="btn btn-primary tree-start" onClick={() => go('shift')}>
          Start Shift
        </button>
      </div>
    </div>
  )
}
