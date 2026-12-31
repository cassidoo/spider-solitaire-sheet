import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The classic sheet lives at the site root and the AG Studio dashboard at /studio/.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        classic: resolve(import.meta.dirname, 'index.html'),
        studio: resolve(import.meta.dirname, 'studio/index.html'),
      },
    },
  },
})
