import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['**/vite.config.{mjs,js,ts,mts}', '**/vitest.config.{mjs,js,ts,mts}', '!vitest.config.{mjs,js,ts,mts}', '!vite.config.{mjs,js,ts,mts}'],
    // Used when running from the workspace root (e.g. the Vitest editor extension).
    // `nx test <lib>` uses each lib's vite.config.mts and writes to coverage/libs/<lib>.
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      reporter: ['text', 'lcov'],
      include: ['libs/*/src/**/*.ts'],
      exclude: ['**/*.spec.ts', '**/test-setup.ts', '**/index.ts'],
    },
  },
});
