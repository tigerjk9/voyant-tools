/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  worker: {
    format: 'es',
  },
  // kiwi-nlp ships a .wasm asset loaded at runtime; keep it out of the
  // dependency pre-bundle so the worker can resolve it correctly.
  optimizeDeps: {
    exclude: ['kiwi-nlp'],
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/analysis/**', 'src/corpus/**'],
      exclude: ['src/**/*.{test,spec}.{ts,tsx}', 'src/**/worker/**'],
      reporter: ['text', 'html'],
    },
  },
});
