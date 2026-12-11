import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-16x16.png',
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'icon.svg',
          'lolwapa-icon.png',
          'og-link-preview.png',
          'assets/aistudio/lolwapa-app-icon-1024_2b66f03e.png',
        ],
        manifest: {
          id: '/',
          name: 'Lolwapa — Property Operations & Portals',
          short_name: 'Lolwapa',
          description:
            'Multi-tenant property operations, automated rent collection via DiscHub, tenant portal, and vendor dispatch.',
          theme_color: '#23140A',
          background_color: '#F7EBD8',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/assets/aistudio/lolwapa-app-icon-1024_2b66f03e.png',
              sizes: '1024x1024',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // In Vite 8 with HMR disabled (DISABLE_HMR=true), vite-plugin-pwa's
      // /@vite-plugin-pwa/pwa-entry-point-loaded calls import.meta.hot.send()
      // immediately on load, throwing SendBeforeConnectError.
      // Registration is already handled cleanly in src/main.tsx via virtual:pwa-register.
      {
        name: 'fix-vite8-pwa-dev-hmr',
        apply: 'serve',
        transformIndexHtml: {
          order: 'post',
          handler(html: string): string {
            if (process.env.DISABLE_HMR === 'true') {
              return html.replace(
                /<script id="vite-plugin-pwa:register-dev-sw"[\s\S]*?<\/script>\s*/i,
                '',
              );
            }
            return html;
          },
        },
        transform(code: string, id: string) {
          if (id.includes('pwa-entry-point-loaded')) {
            return {
              code: code.replace(
                /import\.meta\.hot\.send\(([^)]+)\);/g,
                "if (typeof import.meta.hot !== 'undefined' && import.meta.hot) { import.meta.hot.on('vite:ws:connect', () => import.meta.hot?.send($1)); }",
              ),
              map: null,
            };
          }
          return null;
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
