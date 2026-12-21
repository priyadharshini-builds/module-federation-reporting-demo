import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { federation } from '@module-federation/vite';

const ORIGIN = 'http://localhost:5174';

export default defineConfig({
  // Absolute base so assets (incl. the legacy UMD file in /public) resolve
  // against the remote's origin when the component runs inside the host.
  base: `${ORIGIN}/`,
  server: { port: 5174, strictPort: true, origin: ORIGIN, cors: true },
  preview: { port: 5174, strictPort: true, cors: true },
  plugins: [
    react(),
    federation({
      name: 'reports',
      dts: false,
      filename: 'remoteEntry.js',
      exposes: {
        './ReportPanel': './src/ReportPanel.tsx',
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    }),
  ],
  build: { target: 'esnext' },
});
