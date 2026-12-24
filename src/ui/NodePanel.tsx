import { UPGRADE_BY_ID } from '../game/data/upgrades'
import { canBuy, costOf, levelOf } from '../game/economy'
import { formatNumber } from '../game/format'
import type { UpgradeId } from '../game/types'
import { useStore } from '../state/store'
import CaneIcon from './CaneIcon'

interface Props {
  id: UpgradeId
  onClose(): void
}

export default function NodePanel({ id, onClose }: Props) {
  const save = useStore((s) => s.save)
  const buyUpgrade = useStore((s) => s.buyUpgrade)
  const def = UPGRADE_BY_ID[id]
  const level = levelOf(save.levels, id)
  const maxed = level >= def.maxLevel
  const isRoot = id === 'workshopKey'
  const cost = formatNumber(costOf(id, level))
  const price = (
    <>
      {def.currency === 'cheer' ? '⭐' : <CaneIcon />} {cost}
    </>
  )
  const currencyName = def.currency === 'cheer' ? 'Cheer' : 'Candy Canes'
  const missing = def.requires
    .filter((req) => levelOf(save.levels, req) === 0)
    .map((req) => UPGRADE_BY_ID[req].name)

  return (
    <div className="node-panel" data-branch={def.branch}>
      <div className="node-panel-head">
        <h2 className="node-panel-name">{def.name}</h2>
        <button type="button" className="node-panel-close" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </div>
      <p className="node-panel-desc">{def.description}</p>
      <div className="node-panel-meta">
        <span>
          Level {level} / {def.maxLevel}
        </span>
        {!maxed && !isRoot && (
          <span>
            Cost {price} {currencyName}
          </span>
        )}
      </div>
      {missing.length > 0 && <p className="node-panel-needs">Needs: {missing.join(', ')}</p>}
      {isRoot ? (
        <div className="node-panel-owned">Owned</div>
      ) : (
        <button
          type="button"
          className="btn btn-primary node-panel-buy"
          disabled={!canBuy(save, id)}
          aria-label={maxed ? undefined : `Buy for ${cost} ${currencyName}`}
          onClick={() => buyUpgrade(id)}
        >
          {maxed ? 'Maxed' : <>Buy {price}</>}
        </button>
      )}
    </div>
  )
}
