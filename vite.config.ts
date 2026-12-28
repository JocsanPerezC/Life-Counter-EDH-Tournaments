import path from 'node:path';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // En la app de Android los archivos ya vienen dentro: src/main.tsx lo registra solo en la web.
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Life Counter EDH Tournaments',
        short_name: 'Life Counter',
        description: 'Contador de vidas para Commander (EDH), de 2 a 6 jugadores.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'fullscreen',
        orientation: 'portrait',
        background_color: '#fcfaec',
        theme_color: '#fcfaec',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,ico}'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // El arte de los comandantes y de las cartas de cada modo sigue a la vista sin conexión.
            urlPattern: ({ url }) =>
              url.origin === 'https://cards.scryfall.io' && url.pathname.startsWith('/art_crop/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'commander-art',
              expiration: { maxEntries: 240 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    globals: true,
    projects: [
      { extends: true, test: { name: 'logica', include: ['src/**/*.test.ts'] } },
      {
        extends: true,
        test: {
          name: 'pantallas',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: './src/test/setup.ts',
        },
      },
    ],
  },
});
