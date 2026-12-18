import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Styles load in this order: fonts, colour variables, base rules, layout, components.
import '@fontsource-variable/inter'
import '@fontsource-variable/bitter'
import './styles/fonts.css'
import './styles/variables.css'
import './styles/global.css'
import './styles/layout.css'
import './styles/components.css'
import App from './App'
// Start the app inside the <div id="root"> in index.html.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
