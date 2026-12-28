import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const previewHosts = (process.env.PREVIEW_HOSTS || '').split(',').filter(Boolean);

export default defineConfig({
  // Relative base so the built site works from any sub-path (e.g. GitHub Pages project site).
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: previewHosts.length ? previewHosts : undefined,
  },
  worker: { format: 'es' },
});
