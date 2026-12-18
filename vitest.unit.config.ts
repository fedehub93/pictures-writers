import { defineConfig } from "vitest/config";

import { sharedConfig } from "./vitest.config";

/**
 * The database-free lane. `vitest.config.ts` is the default: its global setup
 * applies migrations, so every run needs the test container. That is right for
 * the suite, but it makes a pure module (an address composer, a parser) wait
 * for the database. This config keeps the same aliases and setup file and
 * drops the migration step:
 *
 *   npm run test:unit -- src/modules/media/lib
 *
 * Pass only tests that never query the database: a Prisma read here fails on
 * connection, not on assertion.
 */
export default defineConfig({
  ...sharedConfig,
  test: {
    globals: false,
    environment: "node",
    setupFiles: ["./tests/setup.ts"],
    testTimeout: 30000,
    // The full suite gives each worker its own clone of the test database and
    // shares it across the files of that worker. Nothing in this lane touches
    // the database, so its files run concurrently without a clone.
    fileParallelism: true,
    exclude: ["node_modules", ".reference/**", ".next/**"],
  },
});
