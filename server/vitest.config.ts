import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Undo vi.spyOn / vi.fn changes after every test so no test leaks into the next.
    restoreMocks: true,
    coverage: {
      include: ['src/**/*.ts'],
      // Process entry points: exercised by running the app, not by unit tests.
      exclude: ['src/index.ts', 'src/db/seed.cli.ts'],
    },
  },
});
