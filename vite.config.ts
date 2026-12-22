import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // File watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      // Ignore server/runtime files so API writes (e.g. database.json audit logs) don't trigger full page reloads.
      watch: process.env.DISABLE_HMR === 'true'
        ? null
        : {
            ignored: ['**/database.json', '**/server.ts', '**/dist/**', '**/.git/**']
          },
    },
  };
});
