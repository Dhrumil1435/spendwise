import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'spendwise-icon.svg', 'spendwise-logo.svg', 'spendwise-logo-dark.svg'],
      manifest: {
        name: 'SpendWise — Personal Finance',
        short_name: 'SpendWise',
        description: 'Track Smart. Spend Wise. Offline-first personal finance management.',
        theme_color: '#059669',
        background_color: '#090d16',
        display: 'standalone',
        start_url: '/',
        icons: [
          {
            src: '/spendwise-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/setup.js',
  },
});
