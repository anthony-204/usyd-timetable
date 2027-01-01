import react from '@vitejs/plugin-react';
import type { PreviewServer, ViteDevServer } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

import handler from '../api/timetable/subjects';
import { licences } from './licences';
import { pages } from './pages';

function timetable(server: PreviewServer | ViteDevServer) {
  server.middlewares.use('/api/timetable/subjects', handler);
}
export default defineConfig({
  plugins: [
    react(),
    { name: 'sydney-timetable', configureServer: timetable, configurePreviewServer: timetable },
    licences(),
    pages(process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : ''),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Weekline',
        short_name: 'Weekline',
        description: 'A timetable planner for University of Sydney students.',
        lang: 'en-AU',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        theme_color: '#305fec',
        background_color: '#ffffff',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cacheId: 'weekline',
        cleanupOutdatedCaches: true,
        globPatterns: ['assets/*.{js,css,woff2}', 'index.html', 'mark.svg', '*.png', '*.txt', 'NOTICE.md', 'LICENSE'],
        globIgnores: ['**/social.png'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api(?:\/|$)/],
      },
    }),
  ],
  test: { environment: 'jsdom', setupFiles: ['./src/testSetup.ts'] },
});
