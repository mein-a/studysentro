import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Mermaid and the PDF reader are loaded only when needed; the main bundle is ~190 kB gzipped.
  build: { chunkSizeWarningLimit: 800 },
})
