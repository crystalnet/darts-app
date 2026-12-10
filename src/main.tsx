import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@fontsource-variable/roboto-flex'
import './ui/ds/tokens.css'
import './ui/ds/base.css'
import { App } from './ui/App'

// autoUpdate SW: the browser only checks for a new version on navigation, so an
// installed PWA resumed from background would stay a launch behind. Check hourly
// and whenever the app comes back to the foreground.
registerSW({
  immediate: true,
  onRegisteredSW(_url, r) {
    if (!r) return
    setInterval(() => void r.update(), 60 * 60 * 1000)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void r.update()
    })
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
