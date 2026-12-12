import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerPockoWorker } from './lib/reminderNotifications'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void registerPockoWorker().catch(() => undefined)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
