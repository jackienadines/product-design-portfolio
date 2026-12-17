import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { installTimeControl } from './dev/timeControl.ts'

// The frame-by-frame control is for development only: it's left out of the
// production build.
if (import.meta.env.DEV) installTimeControl()
const TimeControlPanel = import.meta.env.DEV
  ? lazy(() => import('./dev/TimeControlPanel.tsx'))
  : null

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
      {TimeControlPanel && (
        <Suspense>
          <TimeControlPanel />
        </Suspense>
      )}
    </BrowserRouter>
  </StrictMode>,
)
