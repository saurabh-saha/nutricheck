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
        // The PDF reader (used only when a lab report is added) is fetched on demand, not saved with every install.
        globIgnores: ['**/pdf-*.js', '**/pdf.worker*'],
        // The public /calories pages are separate HTML files, not part of the app: don't answer them with the app shell.
        navigateFallbackDenylist: [/^\/calories/, /^\/sitemap\.xml/, /^\/robots\.txt/],
        // Exercise clips from the R2 bucket: kept on the phone once saved, so they play at the gym with no signal.
        // Range requests (how video players ask for clips) are answered from the saved copy.
        runtimeCaching: [{
          urlPattern: /^https:\/\/pub-[a-z0-9]+\.r2\.dev\/[a-z0-9-]+\.mp4$/,
          handler: 'CacheFirst',
          options: {
            cacheName: 'exercise-videos',
            rangeRequests: true,
            cacheableResponse: { statuses: [200] },
            expiration: { maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 120 },
          },
        }],
      },
      manifest: {
        name: 'NutriCheck',
        short_name: 'NutriCheck',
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
