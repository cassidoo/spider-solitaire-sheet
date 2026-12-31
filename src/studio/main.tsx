import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AgStudioProvider } from 'ag-studio-react'
import '../index.css'
import '../App.css'
import './studio.css'
import { StudioApp } from './StudioApp.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AgStudioProvider licenseKey={import.meta.env.VITE_AG_STUDIO_LICENSE_KEY || undefined}>
      <StudioApp />
    </AgStudioProvider>
  </StrictMode>,
)
