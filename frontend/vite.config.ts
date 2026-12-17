import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // NOMAD_API points the dev server at another API, e.g. a test one on a spare port.
  server: {
    proxy: { '/api': process.env.NOMAD_API ?? 'http://localhost:5240' },
  },
})
