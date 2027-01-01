import react from '@vitejs/plugin-react';
import type { PreviewServer, ViteDevServer } from 'vite';
import { defineConfig } from 'vitest/config';

import handler from '../api/timetable/subjects';
import { licences } from './licences';

function timetable(server: PreviewServer | ViteDevServer) {
  server.middlewares.use('/api/timetable/subjects', handler);
}
export default defineConfig({
  plugins: [
    react(),
    { name: 'sydney-timetable', configureServer: timetable, configurePreviewServer: timetable },
    licences(),
  ],
  test: { environment: 'jsdom', setupFiles: ['./src/testSetup.ts'] },
});
