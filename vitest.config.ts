import path from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

import {
  clampTestWorkerCount,
  resolveTestMaxWorkers,
} from "./tests/test-workers";

const maxWorkers = resolveTestMaxWorkers();

// Vitest applies VITEST_MAX_WORKERS after resolving this file and merges CLI
// options before normal config hooks. Clamp both sources to the same CPU
// budget so a run never creates more worker database clones than it can run.
if (process.env.VITEST_MAX_WORKERS) {
  process.env.VITEST_MAX_WORKERS = String(maxWorkers);
}

const clampMaxWorkers: Plugin = {
  name: "clamp-test-max-workers",
  config(config) {
    const test = (
      config as typeof config & { test?: { maxWorkers?: number | string } }
    ).test;
    if (test?.maxWorkers !== undefined) {
      test.maxWorkers = clampTestWorkerCount(test.maxWorkers);
    }
  },
};

/**
 * What every Vitest lane shares: the source aliases, including the mocks for
 * `server-only` and `next/cache`. `vitest.unit.config.ts` reuses this so a
 * database-free run resolves modules exactly like the full suite.
 */
export const sharedConfig = {
  plugins: [tsconfigPaths(), clampMaxWorkers],
  resolve: {
    alias: {
      "handlebars": path.resolve(__dirname, "node_modules/handlebars/dist/handlebars.js"),
      "server-only": path.resolve(__dirname, "tests/mocks/server-only.ts"),
      "next/cache": path.resolve(__dirname, "tests/mocks/next-cache.ts"),
    },
  },
};

export default defineConfig({
  ...sharedConfig,
  test: {
    globals: false,
    environment: "node",
    globalSetup: "./tests/global-setup.ts",
    setupFiles: ["./tests/setup.ts"],
    testTimeout: 30000,
    // Files run concurrently. Every worker queries its own clone of the
    // migrated, seeded test database (tests/global-setup.ts, tests/setup.ts),
    // so tests that wipe whole tables cannot erase another worker's fixtures.
    fileParallelism: true,
    maxWorkers,
    env: { VITEST_WORKER_DB: "1" },
    exclude: ["node_modules", ".reference/**", ".next/**"],
  },
});
