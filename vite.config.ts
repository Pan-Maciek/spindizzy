import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: 'static',
  build: {
    // three.js alone is ~550 kB minified; keep the warning threshold above it.
    chunkSizeWarningLimit: 600
  }
})
