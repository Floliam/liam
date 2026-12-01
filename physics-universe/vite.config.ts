import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' → die gebaute App läuft in jedem Unterordner (GitHub Pages: /liam/physics/).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: '../physics',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          katex: ['katex'],
          motion: ['framer-motion'],
        },
      },
    },
  },
});
