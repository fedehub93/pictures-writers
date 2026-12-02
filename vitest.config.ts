import path from "node:path";
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

/**
 * What every Vitest lane shares: the source aliases, including the mocks for
 * `server-only` and `next/cache`. `vitest.unit.config.ts` reuses this so a
 * database-free run resolves modules exactly like the full suite.
 */
export const sharedConfig = {
  plugins: [tsconfigPaths()],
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
    fileParallelism: false,
    exclude: ["node_modules", ".reference/**", ".next/**"],
  },
});
