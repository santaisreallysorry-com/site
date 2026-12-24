import { create } from 'zustand'
import { sfx } from '../audio/sfx'
import { buy } from '../game/economy'
import { clearSave, loadSave, newSave, writeSave } from '../game/save'
import type { SaveData, Screen, ShiftResult, UpgradeId } from '../game/types'
import { toWinRecord } from '../game/winCode'

interface Store {
  save: SaveData
  screen: Screen
  lastResult: ShiftResult | null
  rotateHintDismissed: boolean
  dismissRotateHint(): void
  go(screen: Screen): void
  finishIntro(): void
  finishShift(result: ShiftResult): void
  buyUpgrade(id: UpgradeId): void
  resetGame(): void
}

function firstScreen(save: SaveData): Screen {
  const started = save.stats.shifts > 0 || save.cheer > 0 || save.canes > 0
  return save.introSeen || started ? 'title' : 'intro'
}

const initialSave = loadSave()

export const useStore = create<Store>((set, get) => ({
  save: initialSave,
  screen: firstScreen(initialSave),
  lastResult: null,
  rotateHintDismissed: false,
  dismissRotateHint: () => set({ rotateHintDismissed: true }),
  go: (screen) => set({ screen }),
  finishIntro: () => {
    const save: SaveData = { ...get().save, introSeen: true }
    writeSave(save)
    set({ save, screen: 'title' })
  },
  finishShift: (result) => {
    const prev = get().save
    const save: SaveData = {
      ...prev,
      cheer: prev.cheer + result.cheer,
      canes: prev.canes + result.canes,
      stats: {
        shifts: prev.stats.shifts + 1,
        wrapped: prev.stats.wrapped + result.wrapped,
        cheerEarned: prev.stats.cheerEarned + result.cheer,
        playSeconds: prev.stats.playSeconds + result.seconds,
      },
    }
    writeSave(save)
    set({ save, lastResult: result, screen: 'summary' })
  },
  buyUpgrade: (id) => {
    const prev = get().save
    let save = buy(prev, id)
    if (save === prev) return
    const justWon = id === 'loadTheSleigh' && !prev.won
    if (justWon) save = { ...save, won: true, win: toWinRecord(prev.stats) }
    writeSave(save)
    if (justWon) sfx.win()
    else sfx.buy()
    set(justWon ? { save, screen: 'win' } : { save })
  },
  resetGame: () => {
    clearSave()
    set({ save: newSave(), screen: 'intro', lastResult: null })
  },
}))
