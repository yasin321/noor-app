import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

const pkgJson = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
if (!process.env.VITE_APP_VERSION_NAME && pkgJson?.version) {
  process.env.VITE_APP_VERSION_NAME = `v${pkgJson.version}`;
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: ['es2019', 'chrome74'],
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (
              id.includes('/react-dom/') ||
              id.includes('\\react-dom\\') ||
              id.includes('/react/') ||
              id.includes('\\react\\') ||
              id.includes('/scheduler/') ||
              id.includes('\\scheduler\\')
            ) {
              return 'vendor-react';
            }
            if (id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            if (id.includes('@capacitor')) {
              return 'vendor-capacitor';
            }
          }
          if (id.includes('/src/i18n/') || id.includes('\\src\\i18n\\')) {
            return 'i18n-locales';
          }
          if (
            id.includes('quranCatalog.ts') ||
            id.includes('cities.ts')
          ) {
            return 'data-catalogs';
          }
        },
      },
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    host: true,
  },
});