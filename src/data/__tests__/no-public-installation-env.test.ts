import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

/**
 * A per-Installation value in a `NEXT_PUBLIC_*` variable is baked into the
 * client bundle at build time, so one image cannot serve two Installations
 * with different values. The canonical URL and the reCAPTCHA site key come
 * from the request (settings and the public layout), and the Stripe keys come
 * from the Integration row. There is no exception.
 */
const PUBLIC_ENV = /\bNEXT_PUBLIC_[A-Z0-9_]+\b/g;

/**
 * Stripe's keys come from the `stripe` Integration row at request time. Any
 * reference to the old environment names in shipped source would reintroduce a
 * second source of truth (ADR 0023) and, for the publishable key, a
 * per-Installation value baked into the image. The word boundaries keep the
 * `STRIPE_WEBHOOK_SECRET_MESSAGE` constant out of the match.
 */
const STRIPE_ENV_VALUE =
  /\bSTRIPE_(?:API_KEY|WEBHOOK_SECRET|PUBLISHABLE_KEY)\b/;

function collectSource(directory: string): string[] {
  if (!existsSync(directory)) return [];

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) return collectSource(entryPath);
    if (!/\.(?:ts|tsx|mjs|js|cjs|yml|yaml|sh)$/.test(entry.name)) return [];
    if (
      entry.name.includes(".test.") ||
      entryPath.includes(`${path.sep}__tests__${path.sep}`)
    ) {
      return [];
    }

    return [entryPath];
  });
}

const SOURCE_FILES = [
  ...collectSource(path.join(ROOT, "src")),
  ...collectSource(path.join(ROOT, "scripts")),
  ...collectSource(path.join(ROOT, ".github", "workflows")),
  path.join(ROOT, "Dockerfile"),
  path.join(ROOT, "docker-compose.yml"),
  path.join(ROOT, "installation.env.example"),
  path.join(ROOT, "next.config.mjs"),
].filter(existsSync);

function relative(file: string): string {
  return path.relative(ROOT, file);
}

describe("no per-Installation value in the environment", () => {
  it("reads no NEXT_PUBLIC_* value in shipped source", () => {
    const offenders = SOURCE_FILES.flatMap((file) => {
      const source = readFileSync(file, "utf8");
      const names = new Set(source.match(PUBLIC_ENV) ?? []);

      return [...names].map((name) => `${relative(file)}: ${name}`);
    });

    expect(offenders).toEqual([]);
  });

  it("names no Stripe environment variable in shipped source", () => {
    const offenders = SOURCE_FILES.filter((file) =>
      STRIPE_ENV_VALUE.test(readFileSync(file, "utf8")),
    ).map(relative);

    expect(offenders).toEqual([]);
  });

  it("catches every form of a Stripe environment read", () => {
    const sources = [
      "const key = process.env.STRIPE_API_KEY;",
      'const key = process.env["STRIPE_WEBHOOK_SECRET"];',
      "const { STRIPE_PUBLISHABLE_KEY } = process.env;",
      "const key = env.STRIPE_API_KEY;",
    ];

    for (const source of sources) {
      expect(STRIPE_ENV_VALUE.test(source)).toBe(true);
    }
  });
});
