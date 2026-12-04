import { execSync } from "node:child_process";

import { Client } from "pg";

import { resolveTestDatabaseUrl } from "./test-db";

/**
 * The tests may run against a newer PostgreSQL, but not an older one: the
 * migrations and the queries are written for 16, which `docker-compose.test.yml`
 * and the CI service pin. A 14 cluster accepts the schema and answers the
 * suite, so without this check a substituted database produces a green run on
 * an engine neither the docs nor CI use.
 */
const MINIMUM_SERVER_MAJOR = 16;

function targetOf(connectionString: string): string {
  const url = new URL(connectionString);
  return `${url.hostname}:${url.port || "5432"}${url.pathname}`;
}

async function assertServerVersion(connectionString: string): Promise<void> {
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 5_000,
  });

  let serverVersion: string;
  let major: number;
  try {
    await client.connect();
    const { rows } = await client.query<{
      server_version: string;
      server_version_num: string;
    }>(
      "select current_setting('server_version') as server_version, " +
        "current_setting('server_version_num') as server_version_num",
    );
    const row = rows[0];
    serverVersion = row?.server_version ?? "";
    major = Math.floor(Number(row?.server_version_num) / 10_000);
  } catch (cause) {
    throw new Error(
      `Could not read the test database's server version at ` +
        `${targetOf(connectionString)}. Run "npm run db:doctor" for the fix.`,
      { cause },
    );
  } finally {
    await client.end().catch(() => {});
  }

  if (!Number.isFinite(major) || major < MINIMUM_SERVER_MAJOR) {
    throw new Error(
      `The test database at ${targetOf(connectionString)} is PostgreSQL ` +
        `${serverVersion || "unknown"}; this repository targets PostgreSQL ` +
        `${MINIMUM_SERVER_MAJOR} or newer (docker-compose.test.yml and CI pin 16). ` +
        `Run "npm run db:doctor" and start the pinned container.`,
    );
  }
}

export default async function setup() {
  // Run migrations against the dedicated test database only.
  process.env.DATABASE_URL = resolveTestDatabaseUrl();

  await assertServerVersion(process.env.DATABASE_URL);

  // Advisory locking is disabled because the test runner may invoke this
  // setup repeatedly in quick succession.
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: {
      ...process.env,
      PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "true",
    },
  });
}
