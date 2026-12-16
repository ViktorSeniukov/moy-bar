/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

// Версия сборки для «Журнал» → «Данные»: короткий хэш коммита и время сборки.
function commitHash(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
}

// Журнал изменений: последние коммиты (хэш, дата, заголовок); разбор — src/domain/changelog.ts.
function commitLog(): { h: string; d: string; s: string }[] {
  try {
    const out = execSync('git log -n 150 --abbrev=7 --format=%h%x1f%cI%x1f%s', { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    return out
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [h, d, s] = line.split('\x1f');
        return { h, d, s };
      });
  } catch {
    return [];
  }
}

// base './' — чтобы сборка работала и на GitHub Pages (/moy-bar/), и в превью.
export default defineConfig({
  base: './',
  define: {
    __APP_COMMIT__: JSON.stringify(commitHash()),
    __APP_BUILT__: JSON.stringify(new Date().toISOString()),
    __APP_CHANGELOG__: JSON.stringify(commitLog()),
  },
  plugins: [
    react(),
    VitePWA({
      // 'prompt': новая версия ждёт, пока пользователь нажмёт «Обновить» на плашке,
      // чтобы перезагрузка не сбросила то, что сейчас вводится.
      registerType: 'prompt',
      // регистрирует src/sync/pwa.ts (registerPwa) — только вне iframe и по https/localhost
      injectRegister: false,
      // иконки из public/ попадают в precache через globPatterns
      includeManifestIcons: false,
      manifest: {
        name: 'Мой бар',
        short_name: 'Мой бар',
        description: 'Склад домашнего бара и барная карта со сверкой ингредиентов',
        lang: 'ru',
        start_url: './#sklad',
        scope: './',
        display: 'standalone',
        background_color: '#12493a',
        theme_color: '#12493a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    // firestore грузится лениво отдельным чанком (~700 КБ) — только когда облако включено
    chunkSizeWarningLimit: 800,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    // фиктивный конфиг Firebase: тесты облака работают на поддельном SDK и не ходят в сеть
    env: {
      VITE_FIREBASE_API_KEY: 'test-api-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'test.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'test',
      VITE_FIREBASE_APP_ID: '1:0:web:test',
    },
  },
});
