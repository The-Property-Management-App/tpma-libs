/// <reference types="vitest" />
import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/libs/api-client',
  plugins: [angular()],
  resolve: { tsconfigPaths: true },
  test: {
    name: 'api-client',
    passWithNoTests: false,
    globals: true,
    environment: 'jsdom',
    setupFiles: ['src/test-setup.ts'],
    include: ['src/**/*.spec.ts'],
    reporters: ['default'],
    coverage: {
      enabled: !!process.env.CI,
      provider: 'v8',
      reportsDirectory: '../../coverage/libs/api-client',
      reporter: ['text', 'lcov'],
    },
  },
}));
