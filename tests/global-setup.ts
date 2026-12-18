import { execSync } from "node:child_process";

import { Client } from "pg";

import { resolveTestDatabaseUrl } from "./test-db";
import {
  clampTestWorkerCount,
  resolveTestMaxWorkers,
  testDatabaseName,
  testWorkerDatabaseName,
} from "./test-workers";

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

/**
 * Starts the base test database from an empty public schema so every run's
 * clones match a fresh CI database rather than carrying rows a previous run
 * or an older serial suite left behind. The test database is disposable; the
 * fixed statements name only the schema the Prisma migrations own.
 */
async function resetTestSchema(connectionString: string): Promise<void> {
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 5_000,
  });

  try {
    await client.connect();
    await client.query("drop schema if exists public cascade");
    await client.query("create schema public");
  } catch (cause) {
    throw new Error(
      `Could not reset the test database schema at ` +
        `${targetOf(connectionString)}. Make sure no other test run or ` +
        "database client is connected to the test database.",
      { cause },
    );
  } finally {
    await client.end().catch(() => {});
  }
}

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replaceAll('"', '""')}"`;
}

/**
 * Creates the singleton Installation Settings row through the application's
 * own bootstrap, with its Seo and default social channels, so tests that read
 * Settings do not depend on whichever earlier file happened to create it.
 * The migrated base schema is empty at this point, so this makes every
 * worker clone start from the same seeded Installation.
 */
async function seedInstallationSettings(): Promise<void> {
  const { db } = await import("@/lib/db");
  const { getSettings } = await import("@/data/settings");

  try {
    await getSettings();
  } finally {
    await db.$disconnect();
  }
}

/**
 * Each Vitest worker gets its own clone of the migrated, seeded test database
 * so files can run in parallel even when a test calls an unscoped
 * `deleteMany()`: it only wipes its worker's copy. Cloning with
 * `CREATE DATABASE ... TEMPLATE` keeps every schema, migration-seeded row and
 * enum intact without replaying the 100+ migrations per worker. PostgreSQL
 * cannot bind DDL identifiers, so they come from the validated `.env.test`
 * database name and fixed `_w<N>` suffix and are quoted instead.
 */
async function recreateWorkerDatabases(
  baseConnectionString: string,
  workerCount: number,
): Promise<void> {
  const client = new Client({
    connectionString: baseConnectionString,
    connectionTimeoutMillis: 5_000,
  });

  try {
    await client.connect();

    const template = testDatabaseName(baseConnectionString);
    const databases = Array.from({ length: workerCount }, (_, index) =>
      testWorkerDatabaseName(baseConnectionString, String(index + 1)),
    );

    // Drop every clone from a previous run, including slots beyond the current
    // worker budget (the override may have been larger).
    const prefix = `${template}_w`;
    const existing = await client.query<{ datname: string }>(
      "select datname from pg_database where not datistemplate",
    );
    const stale = existing.rows
      .map((row) => row.datname)
      .filter(
        (name) =>
          name.startsWith(prefix) &&
          /^[1-9][0-9]*$/.test(name.slice(prefix.length)),
      );
    const toDrop = new Set([...stale, ...databases]);

    for (const database of toDrop) {
      await client.query(
        "select pg_terminate_backend(pid) from pg_stat_activity " +
          "where datname = $1 and pid <> pg_backend_pid()",
        [database],
      );
      await client.query(
        `drop database if exists ${quoteIdentifier(database)}`,
      );
    }

    for (const database of databases) {
      await client.query(
        `create database ${quoteIdentifier(database)} template ${quoteIdentifier(template)}`,
      );
    }
  } catch (cause) {
    throw new Error(
      `Could not recreate the per-worker test databases from ` +
        `${targetOf(baseConnectionString)}. Make sure no other test run or ` +
        "database client is connected to the test database.",
      { cause },
    );
  } finally {
    await client.end().catch(() => {});
  }
}

export default async function setup(project?: {
  config?: { maxWorkers?: number };
}) {
  // Run migrations against the dedicated test database only.
  process.env.DATABASE_URL = resolveTestDatabaseUrl();

  await assertServerVersion(process.env.DATABASE_URL);
  await resetTestSchema(process.env.DATABASE_URL);

  try {
    // Advisory locking is disabled because the test runner may invoke this
    // setup repeatedly in quick succession. Output stays quiet on success: the
    // schema is reset every run, so there are always 100+ migrations to leave
    // out of a normal test run; a failure carries the command output instead.
    execSync("npx prisma migrate deploy", {
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
      env: {
        ...process.env,
        PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK: "true",
      },
    });
  } catch (cause) {
    const failure = cause as { stdout?: unknown; stderr?: unknown };
    const output = [failure.stdout, failure.stderr]
      .filter(Boolean)
      .map(String)
      .join("\n");
    throw new Error(
      `prisma migrate deploy failed against the test database at ` +
        `${targetOf(process.env.DATABASE_URL)}.\n${output}`,
      { cause },
    );
  }

  // The project carries the worker count the run actually resolved, including
  // a CLI `--maxWorkers` override; keep it within the clone budget even if a
  // custom config bypassed the clamp plugin.
  const workerCount = clampTestWorkerCount(
    project?.config?.maxWorkers ?? resolveTestMaxWorkers(),
  );
  await seedInstallationSettings();
  await recreateWorkerDatabases(process.env.DATABASE_URL, workerCount);
}
