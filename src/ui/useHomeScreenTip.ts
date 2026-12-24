import { useState } from 'react'
import { readPlatform, shouldShowHomeScreenTip } from './platform'

export const TIP_KEY = 'wrapping-rush-a2hs-tip'

function tipDismissed(): boolean {
  try {
    return localStorage.getItem(TIP_KEY) !== null
  } catch {
    return false
  }
}

function rememberDismissal() {
  try {
    localStorage.setItem(TIP_KEY, '1')
  } catch {
    return
  }
}

export function useHomeScreenTip(): { visible: boolean; dismiss: () => void } {
  const [visible, setVisible] = useState(() => shouldShowHomeScreenTip(readPlatform()) && !tipDismissed())
  const dismiss = () => {
    rememberDismissal()
    setVisible(false)
  }
  return { visible, dismiss }
}
