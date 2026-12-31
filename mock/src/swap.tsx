// The mock of the review page: each case is one real transaction.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { startEmpty } from './components/address/book'
import { ReviewPage } from './components/review/ReviewPage'

startEmpty()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ReviewPage />
  </StrictMode>,
)
