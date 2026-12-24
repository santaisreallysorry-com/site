export interface PlatformFacts {
  userAgent: string
  maxTouchPoints: number
  navigatorStandalone: boolean
  displayStandalone: boolean
}

const OTHER_BROWSERS =
  /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|YaBrowser|Brave|FBAN|FBAV|Instagram|Line\/|Chrome\/|Chromium\/|Edg\/|Firefox\//

export function isAppleTouchDevice(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1
}

export function isStandalone(facts: Pick<PlatformFacts, 'navigatorStandalone' | 'displayStandalone'>): boolean {
  return facts.navigatorStandalone || facts.displayStandalone
}

export function shouldShowHomeScreenTip(facts: PlatformFacts): boolean {
  if (isStandalone(facts)) return false
  if (!isAppleTouchDevice(facts.userAgent, facts.maxTouchPoints)) return false
  return /Safari\//.test(facts.userAgent) && !OTHER_BROWSERS.test(facts.userAgent)
}

export function readPlatform(): PlatformFacts {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { userAgent: '', maxTouchPoints: 0, navigatorStandalone: false, displayStandalone: false }
  }
  const matches = (query: string) => window.matchMedia(query).matches
  const installedFullscreen = matches('(display-mode: fullscreen)') && !document.fullscreenElement
  return {
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone === true,
    displayStandalone: matches('(display-mode: standalone)') || installedFullscreen,
  }
}
