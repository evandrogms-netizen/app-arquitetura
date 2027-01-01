import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { notifyNativeAppReady } from './services/otaUpdater'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

queueMicrotask(() => {
  void notifyNativeAppReady()
})
