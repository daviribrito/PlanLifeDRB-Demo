import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Testes da demonstração (src/demo): a API inteira rodando com os substitutos do navegador e PGlite em memória.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const shim = (f: string) => resolve(ROOT, 'apps/web/src/demo/shims', f);

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify('0.0.0'),
    __APP_BUILD__: JSON.stringify('dev'),
    __APP_CHANNEL__: JSON.stringify('dev'),
    __APP_BUILT_AT__: JSON.stringify('2026-01-01T00:00:00.000Z'),
  },
  resolve: {
    alias: [
      { find: /^node:crypto$/, replacement: shim('crypto.ts') },
      { find: /^node:async_hooks$/, replacement: shim('async-hooks.ts') },
      { find: /^(\.\.\/)+lib\/totp\.js$/, replacement: shim('totp.ts') },
      { find: /^node:fs\/promises$/, replacement: shim('fs-promises.ts') },
      { find: /^node:(fs|path|url|sqlite)$/, replacement: shim('node-empty.ts') },
    ],
  },
  test: {
    include: ['src/demo/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
