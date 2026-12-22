/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// base './' makes the build work under any GitHub Pages repository name
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      // never reload by itself mid-work: the app shows "new version" and the user taps to update
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'מתכנן המטבח',
        short_name: 'מטבח',
        description: 'תכנון מטבח בתלת־ממד: ארונות, מידות, גימורים, חזיתות והדמיה ריאליסטית.',
        lang: 'he',
        dir: 'rtl',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'any',
        background_color: '#f4f3f0',
        theme_color: '#3f474e',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,jpg,svg,woff2,webmanifest}'],
        // the farm game (/farm/), the gang game (/loko/) and the plumbing site (/zuaretz/) are separate pages with their own files,
        // never kept in this offline cache, so every visit gets their latest version
        globIgnores: ['farm/**', 'loko/**', 'zuaretz/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        // older versions under /v1/ etc. and the pages under /farm/, /loko/ and /zuaretz/ have their own pages
        navigateFallbackDenylist: [/\/v\d+\//, /\/farm\//, /\/loko\//, /\/zuaretz\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 2500,
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [
            { name: 'three', test: /node_modules[\\/](three|three-mesh-bvh)[\\/]/ },
            { name: 'r3f', test: /node_modules[\\/]@react-three/ },
            { name: 'pathtracer', test: /node_modules[\\/]three-gpu-pathtracer/ },
          ],
        },
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
