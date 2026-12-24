import { useEffect, useState } from 'react'
import { useStore } from '../state/store'

const QUERY = '(orientation: portrait)'

function isPortrait(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(QUERY).matches
}

export function useNeedsRotate(): boolean {
  const dismissed = useStore((s) => s.rotateHintDismissed)
  const [portrait, setPortrait] = useState(isPortrait)

  useEffect(() => {
    const media = window.matchMedia(QUERY)
    const update = () => setPortrait(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  return portrait && !dismissed
}
