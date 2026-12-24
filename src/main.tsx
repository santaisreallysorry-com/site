import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { installMidiLibrary } from './audio/midiLibrary'
import { music } from './audio/music'
import { sfx } from './audio/sfx'
import './index.css'

if (/\/check$/.test(location.pathname)) {
  location.replace(`${location.pathname}/${location.search}`)
} else {
  window.addEventListener(
    'pointerdown',
    () => {
      sfx.unlock()
      music.start()
    },
    { capture: true },
  )
  if (import.meta.env.DEV) Object.assign(window, { __sfx: sfx, __music: music })
  window.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('.btn')) sfx.click()
  })
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  void installMidiLibrary(music)
}
