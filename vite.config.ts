import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base './' makes the build work under any GitHub Pages repo name
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
