import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const root = dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  // relative asset paths, so the build also works under github.io/onay/
  base: './',
  plugins: [react(), tailwindcss()],
  // five pages: the whole mock, the simulation step alone to share, the review page with its cases, the app window with tabs, and the address badges
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        simulation: resolve(root, 'simulation.html'),
        swap: resolve(root, 'swap.html'),
        frame: resolve(root, 'frame.html'),
        addresses: resolve(root, 'addresses.html'),
      },
    },
  },
})
