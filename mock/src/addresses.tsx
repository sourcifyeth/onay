// The mock of the address badges: each state of an address at each place of the app.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AddressesPage } from './components/address/AddressesPage'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AddressesPage />
  </StrictMode>,
)
