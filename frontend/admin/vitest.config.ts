import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import { createImportPaths } from '../buildTools/importPaths.ts';

const frontendFolder = resolve(import.meta.dirname, '..');

export default defineConfig({
  root: frontendFolder,
  resolve: { alias: createImportPaths(frontendFolder, 'admin') },
  cacheDir: '/tmp/vitest',
  test: {
    environment: 'node',
    // Style files are empty in tests, except the one whose colours are checked.
    css: { include: /tokens\.scss/ },
    // Checks run in containers that are deleted afterwards, so a cache is useless.
    fsModuleCache: false,
    include: ['{admin,shared,buildTools}/**/*.test.{ts,tsx}'],
  },
});
