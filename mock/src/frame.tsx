// The mock of the app window: the tab row, the home page, the requests and the settings.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { startEmpty } from './components/address/book'
import { FramePage } from './components/frame/FramePage'

startEmpty()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FramePage />
  </StrictMode>,
)
