import { resolveTestDatabaseUrl } from "./test-db";
import { resolveTestWorkerDatabaseUrl } from "./test-workers";

const testDatabaseUrl = resolveTestDatabaseUrl();

// Override the DATABASE_URL used by every worker (src/shared/lib/db.ts reads
// process.env.DATABASE_URL). The full suite sets VITEST_WORKER_DB from
// vitest.config.ts and points each worker at its own clone of the migrated
// test database, created by tests/global-setup.ts. The database-free lane does
// not set the flag and keeps the base URL without needing the clones.
process.env.DATABASE_URL =
  process.env.VITEST_WORKER_DB === "1"
    ? resolveTestWorkerDatabaseUrl(
        testDatabaseUrl,
        process.env.VITEST_POOL_ID,
      )
    : testDatabaseUrl;

// React 19 only treats act() as a test-environment primitive when this flag is
// set. Without it every state update inside act() logs "The current testing
// environment is not configured to support act(...)", which hides the useful
// "update not wrapped in act" warning instead of surfacing it.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;
