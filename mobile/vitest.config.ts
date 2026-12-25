import path from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@spendwise/finance-core': path.resolve(__dirname, '../packages/finance-core/src/index.js'),
    },
  },
  test: {
    environment: 'node',
    globals: true,
  },
});
