import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import '@fontsource-variable/geist'
import './style.css'
import { Providers } from './context'
import { App } from './App'
createRoot(document.getElementById('root')).render(<HashRouter><Providers><App/><Toaster position="bottom-right" richColors closeButton/></Providers></HashRouter>)
