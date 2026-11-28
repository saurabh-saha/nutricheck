import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // `npm run dev` has no Netlify functions, so the AI would always fail locally. Send those requests to the QA site
  // (the server already allows localhost origins).
  server: {
    proxy: {
      '/.netlify/functions': { target: 'https://qa--nutrichecks.netlify.app', changeOrigin: true, secure: true },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/main.jsx (auto-reload on update)
      workbox: {
        // A new version takes over immediately, even if the open page runs old code.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
      manifest: {
        name: 'NutriCheck🥗',
        short_name: 'NutriCheck🥗',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#317EFB',
        icons: [
          {
            src: 'pwa-icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      }
    })
  ],
  test: {
    globals: true,
    environment: 'jsdom',
  },
})
