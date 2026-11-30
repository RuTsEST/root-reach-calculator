import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/root-reach-calculator/',
  build: {
    outDir: 'dist',
  },
  server: {
    // Match production path so local links and assets behave like GH Pages
    open: '/root-reach-calculator/',
  },
});
