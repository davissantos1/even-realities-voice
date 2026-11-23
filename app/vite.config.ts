import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    host: true,
    port: Number(process.env.VITE_PORT || 5173),
    strictPort: true,
    // Dev: the app calls /api on the same origin; Vite forwards to the NextUp backend.
    proxy: { '/api': `http://127.0.0.1:${process.env.PORT || 8787}` },
  },
  build: { target: 'esnext' },
})
