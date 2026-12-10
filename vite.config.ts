/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// BASE: ścieżka, pod którą aplikacja będzie hostowana (np. '/wydatki/' na GitHub Pages).
const base = process.env.BASE ?? '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Wydatki',
        short_name: 'Wydatki',
        description: 'Prywatny budżet domowy z szyfrowaną synchronizacją przez OneDrive',
        lang: 'pl',
        display: 'standalone',
        start_url: base,
        scope: base,
        background_color: '#f5f5f2',
        theme_color: '#f5f5f2',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
  },
})
