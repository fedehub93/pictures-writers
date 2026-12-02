#!/usr/bin/env node
/**
 * Report whether the databases this repo expects are reachable, on the
 * PostgreSQL major its compose files pin, and name the command that fixes each
 * failure.
 *
 *   npm run db:doctor
 *
 * The test database (`.env.test`, PostgreSQL 16) gates `npm test`; the agent
 * database (`.env.agent`, PostgreSQL 18) gates `npm run dev:agent` and
 * `npm run build:agent`. Only the test database decides the exit code: a code
 * change must always be able to run the suite.
 *
 * Run from the repo root, like the tests: `.env.test` is resolved relative to
 * the working directory.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { parse as parseEnv } from "dotenv";
import { Client } from "pg";

import { resolveTestDatabaseUrl } from "../tests/test-db";

interface Target {
  label: string;
  envFile: string;
  minimumMajor: number;
  required: boolean;
  /** The npm script that starts the container holding this database. */
  startCommand: string;
  connectionString: () => string;
}

interface Inspection {
  version: string;
  major: number;
}

const AGENT_ENV = path.join(process.cwd(), ".env.agent");

function loadAgentUrl(): string {
  if (!existsSync(AGENT_ENV)) {
    throw new Error('the file is missing; run "npm run agent:env"');
  }

  const url = parseEnv(readFileSync(AGENT_ENV, "utf8")).DATABASE_URL?.trim();
  if (!url) {
    throw new Error('DATABASE_URL is missing; run "npm run agent:env"');
  }

  return url;
}

const TARGETS: Target[] = [
  {
    label: "Test database",
    envFile: ".env.test",
    minimumMajor: 16,
    required: true,
    startCommand: "npm run test:db:up",
    connectionString: resolveTestDatabaseUrl,
  },
  {
    label: "Agent database",
    envFile: ".env.agent",
    minimumMajor: 18,
    required: false,
    startCommand: "npm run dev:db:up",
    connectionString: loadAgentUrl,
  },
];

function fail(text: string): void {
  console.log(`  FAIL ${text}`);
}

function ok(text: string): void {
  console.log(`  OK   ${text}`);
}

function warn(text: string): void {
  console.log(`  WARN ${text}`);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function describeConnectionError(error: unknown): string {
  const code = (error as { code?: string }).code;
  const message = messageOf(error);

  if (code === "ECONNREFUSED") return "no server is listening on that address";
  if (code === "ENOTFOUND") return "the host does not resolve";
  if (code === "3D000") return "the database does not exist";
  if (code === "28P01" || /password authentication failed/.test(message)) {
    return "the server rejected the credentials";
  }

  return message;
}

async function inspect(connectionString: string): Promise<Inspection> {
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 5_000,
  });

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
    if (!row) throw new Error("the server returned no version row");

    return {
      version: row.server_version,
      major: Math.floor(Number(row.server_version_num) / 10_000),
    };
  } finally {
    await client.end().catch(() => {});
  }
}

function dockerStatus(): { ok: boolean; message: string } {
  try {
    const version = execFileSync(
      "docker",
      ["info", "--format", "{{.ServerVersion}}"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 4_000 },
    ).trim();

    return { ok: true, message: version };
  } catch (error) {
    const stderr = (error as { stderr?: Buffer | string }).stderr;
    const text =
      typeof stderr === "string" ? stderr : (stderr?.toString() ?? "");
    const firstLine = text.trim().split(/\r?\n/)[0];

    return { ok: false, message: firstLine || messageOf(error) };
  }
}

async function main(): Promise<number> {
  console.log("db:doctor\n");

  const hints = new Set<string>();
  let requiredFailure = false;
  let unreachable = false;

  for (const target of TARGETS) {
    console.log(`${target.label} (${target.envFile})`);

    let connectionString: string;
    try {
      connectionString = target.connectionString();
    } catch (error) {
      (target.required ? fail : warn)(messageOf(error));
      if (target.required) requiredFailure = true;
      console.log();
      continue;
    }

    const url = new URL(connectionString);
    console.log(
      `  read ${url.hostname}:${url.port || "5432"}${url.pathname}`,
    );

    try {
      const { version, major } = await inspect(connectionString);
      ok(`PostgreSQL ${version}`);

      if (major < target.minimumMajor) {
        (target.required ? fail : warn)(
          `this database is PostgreSQL ${major}; it must be ` +
            `${target.minimumMajor} or newer`,
        );
        hints.add(target.startCommand);
        if (target.required) requiredFailure = true;
      }
    } catch (error) {
      unreachable = true;
      (target.required ? fail : warn)(describeConnectionError(error));
      hints.add(target.startCommand);
      if (target.required) requiredFailure = true;
    }

    console.log();
  }

  if (unreachable) {
    const docker = dockerStatus();
    if (docker.ok) {
      console.log(`  Docker engine ${docker.message}`);
    } else {
      warn(`the Docker engine is not reachable: ${docker.message}`);
      console.log("       Start Docker before the compose scripts.");
    }
    console.log();
  }

  if (hints.size === 0) {
    console.log("Nothing to fix.");
    return 0;
  }

  console.log("Next:");
  for (const hint of hints) console.log(`  - ${hint}`);

  return requiredFailure ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`db:doctor failed unexpectedly: ${messageOf(error)}`);
    process.exit(1);
  },
);
