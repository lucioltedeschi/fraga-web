import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: { host: true, port: 5173, allowedHosts: true },
  preview: { host: true, port: 4173, allowedHosts: true },
  build: { target: 'es2020', chunkSizeWarningLimit: 1200 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['img/*.png', 'img/*.webp'],
      manifest: {
        name: 'FRAGA — La atracción del fuego',
        short_name: 'FRAGA',
        description: 'Estufa exterior a pellets. Experiencia interactiva 3D.',
        lang: 'es',
        start_url: '/?modo=kiosco',
        scope: '/',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#04241c',
        theme_color: '#07382C',
        icons: [
          { src: '/img/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,webp,glb,bin}'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/media/'),
            handler: 'CacheFirst',
            options: { cacheName: 'fraga-media', rangeRequests: true, cacheableResponse: { statuses: [0, 200] }, expiration: { maxEntries: 80 } },
          },
        ],
      },
    }),
  ],
});
