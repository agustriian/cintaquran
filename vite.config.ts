import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'CintaQuran — Hafalan & Murojaah',
        short_name: 'CintaQuran',
        description: "Baca Al-Qur'an, setor hafalan pakai suara, dan murojaah sambil main. Gratis tanpa iklan.",
        lang: 'id',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'any',
        background_color: '#F3F6F4',
        theme_color: '#0F5257',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,ttf}', 'mushaf/meta.json'],
        globIgnores: ['qpc1/p*.woff2'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            // halaman mushaf standar 15 baris (file statis milik aplikasi)
            urlPattern: ({ url }) => (url.pathname.startsWith('/mushaf/') && url.pathname.endsWith('.json')) || url.pathname.startsWith('/qpc1/'),
            handler: 'CacheFirst',
            options: { cacheName: 'mushaf-1405-v1', expiration: { maxEntries: 1300, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            // teks, latin, terjemahan: tampil cepat dari cache, diperbarui di belakang
            urlPattern: /^https:\/\/equran\.id\/api\/v2\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'quran-api', expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 90 } },
          },
          {
            // halaman mushaf (rasm Utsmani)
            urlPattern: /^https:\/\/api\.alquran\.cloud\/v1\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'mushaf-api', expiration: { maxEntries: 700, maxAgeSeconds: 60 * 60 * 24 * 180 } },
          },
        ],
      },
    }),
  ],
});
