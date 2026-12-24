import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { sfx } from './audio/sfx'
import './index.css'

if (/\/check$/.test(location.pathname)) {
  location.replace(`${location.pathname}/${location.search}`)
} else {
  window.addEventListener('pointerdown', () => sfx.unlock(), { capture: true })
  window.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('.btn')) sfx.click()
  })
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
