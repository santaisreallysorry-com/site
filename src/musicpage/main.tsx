import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { music } from '../audio/music'
import { sfx } from '../audio/sfx'
import MusicPage from './MusicPage'
import './music.css'

if (import.meta.env.DEV) Object.assign(window, { __sfx: sfx, __music: music })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MusicPage />
  </StrictMode>,
)
