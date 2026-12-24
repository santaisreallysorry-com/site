import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import CheckPage from './CheckPage'
import './check.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CheckPage />
  </StrictMode>,
)
