import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Search tests take 2-4 s on a developer machine and about four times that on a CI runner.
    testTimeout: 30_000,
    include: [
      'packages/*/src/**/*.test.ts',
      'apps/*/src/**/*.test.{ts,tsx}',
      'scripts/**/*.test.ts',
    ],
  },
});
