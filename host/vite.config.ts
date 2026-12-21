import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { federation } from '@module-federation/vite';

export default defineConfig({
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  plugins: [
    react(),
    federation({
      name: 'host',
      dts: false,
      remotes: {
        reports: {
          type: 'module',
          name: 'reports',
          entry: 'http://localhost:5174/remoteEntry.js',
          entryGlobalName: 'reports',
          shareScope: 'default',
        },
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    }),
  ],
  build: { target: 'esnext' },
});
