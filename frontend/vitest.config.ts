import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: rootDir,
  resolve: {
    alias: {
      '@shared': path.resolve(rootDir, 'src/shared'),
      '@app': path.resolve(rootDir, 'src/app'),
      '@admin': path.resolve(rootDir, 'src/admin'),
    },
  },
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
  },
});
