import { availableParallelism } from "node:os";

/**
 * The full suite runs with a small fixed worker budget by default: every
 * worker owns a clone of the test database and a pair of Prisma pools of up
 * to four connections each (`src/lib/db.ts`, `src/shared/lib/db.ts`). Four
 * workers stay comfortably inside PostgreSQL's default `max_connections` and
 * a laptop's memory. `VITEST_MAX_WORKERS` and `--maxWorkers` override the
 * budget, capped at the machine's available parallelism.
 */
const DEFAULT_TEST_MAX_WORKERS = 4;

const POSTGRES_IDENTIFIER_LIMIT = 63;

function parseWorkerBudget(value: number | string | undefined): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : undefined;
  }
  if (typeof value !== "string") return undefined;

  const text = value.trim();
  if (!text) return undefined;

  if (text.endsWith("%")) {
    const percent = Number.parseInt(text, 10);
    if (!Number.isFinite(percent) || percent <= 0) return undefined;
    return Math.max(1, Math.round((percent / 100) * availableParallelism()));
  }

  const parsed = Number.parseInt(text, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

/**
 * Caps a requested worker count (or the default when none is given) at the
 * available CPU parallelism. Keep enough headroom for the database clones the
 * run creates: one per worker in `tests/global-setup.ts`.
 */
export function clampTestWorkerCount(
  requested: number | string | undefined,
): number {
  const workers = parseWorkerBudget(requested) ?? DEFAULT_TEST_MAX_WORKERS;
  return Math.max(1, Math.min(workers, availableParallelism()));
}

export function resolveTestMaxWorkers(): number {
  return clampTestWorkerCount(process.env.VITEST_MAX_WORKERS);
}

export function testDatabaseName(connectionString: string): string {
  const url = new URL(connectionString);
  const name = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!name) {
    throw new Error(
      `The test DATABASE_URL must name a database: ${maskConnectionString(connectionString)}`,
    );
  }
  return name;
}

/**
 * Name of the database one Vitest worker runs against. It is cloned from the
 * migrated test database by `tests/global-setup.ts` and kept independent so
 * the tests that call an unscoped `deleteMany()` cannot delete another
 * worker's fixtures.
 */
export function testWorkerDatabaseName(
  connectionString: string,
  poolId: string,
): string {
  if (!/^[1-9][0-9]*$/.test(poolId)) {
    throw new Error(`Unexpected Vitest pool id "${poolId}".`);
  }

  const name = `${testDatabaseName(connectionString)}_w${poolId}`;
  if (Buffer.byteLength(name, "utf8") > POSTGRES_IDENTIFIER_LIMIT) {
    throw new Error(
      `The per-worker test database name "${name}" exceeds PostgreSQL's ` +
        `${POSTGRES_IDENTIFIER_LIMIT}-byte identifier limit. Use a shorter ` +
        "database name in .env.test.",
    );
  }

  return name;
}

export function resolveTestWorkerDatabaseUrl(
  connectionString: string,
  poolId: string | undefined,
): string {
  if (!poolId) {
    throw new Error(
      "VITEST_POOL_ID is missing: the worker database URL can only be " +
        "resolved inside a Vitest worker.",
    );
  }

  const url = new URL(connectionString);
  url.pathname = `/${testWorkerDatabaseName(connectionString, poolId)}`;
  return url.toString();
}

function maskConnectionString(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    if (url.password) url.password = "***";
    return url.toString();
  } catch {
    return connectionString;
  }
}
