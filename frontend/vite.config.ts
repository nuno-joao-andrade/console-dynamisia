import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

/**
 * Dual strictly isolated Vite build targets (BKO-004, TEC-FE-1, TEC-PORT-1):
 * - VITE_TARGET=app   -> frontend/app/index.html   -> frontend/dist/app/   (dev port 9010 -> API 9000)
 * - VITE_TARGET=admin -> frontend/admin/index.html -> frontend/dist/admin/ (dev port 9011 -> Admin API 9001)
 */
const target = process.env.VITE_TARGET === 'admin' ? 'admin' : 'app';
const devPort = target === 'admin' ? 9011 : 9010;
if (devPort < 9000) {
  throw new Error(`TEC-PORT-1 violation: frontend devPort=${devPort} must be >= 9000`);
}

export default defineConfig({
  plugins: [
    {
      name: 'redirect-root-to-base',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const url = (req as { url?: string }).url;
          if (url === '/' || url === '') {
            res.statusCode = 302;
            res.setHeader('Location', `/${target}/`);
            res.end();
            return;
          }
          next();
        });
      },
    },
  ],
  esbuild: {
    jsx: 'automatic',
  },
  root: path.resolve(rootDir, target),
  base: `/${target}/`,
  publicDir: path.resolve(rootDir, 'public'),
  resolve: {
    alias: {
      '@shared': path.resolve(rootDir, 'src/shared'),
      ...(target === 'app'
        ? { '@app': path.resolve(rootDir, 'src/app') }
        : { '@admin': path.resolve(rootDir, 'src/admin') }),
    },
  },
  server: {
    host: '0.0.0.0',
    port: devPort,
    strictPort: true,
    fs: {
      allow: [rootDir],
    },
    proxy:
      target === 'admin'
        ? {
            '/admin/api': {
              target: 'http://127.0.0.1:9001',
              changeOrigin: false,
            },
            '/admin/healthz': {
              target: 'http://127.0.0.1:9001',
              changeOrigin: false,
            },
          }
        : {
            '/api': {
              target: 'http://127.0.0.1:9000',
              changeOrigin: false,
            },
            '/healthz': {
              target: 'http://127.0.0.1:9000',
              changeOrigin: false,
            },
          },
  },
  preview: {
    port: devPort,
    strictPort: true,
  },
  build: {
    outDir: path.resolve(rootDir, 'dist', target),
    emptyOutDir: true,
    manifest: true,
    // Keep all @fontsource woff/woff2 assets as same-origin files so strict CSP `font-src 'self'` never blocks data: URIs.
    assetsInlineLimit: 0,
    rollupOptions: {
      input: path.resolve(rootDir, target, 'index.html'),
    },
  },
});
