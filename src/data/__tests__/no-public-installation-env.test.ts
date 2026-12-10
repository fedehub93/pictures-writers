import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

/**
 * A per-Installation value in a `NEXT_PUBLIC_*` variable is baked into the
 * client bundle at build time, so one image cannot serve two Installations
 * with different values. The canonical URL and the reCAPTCHA site key now come
 * from the request (settings and the public layout); the Stripe publishable key
 * is the one value still waiting for its Integration
 * (`.scratch/stripe-integration/spec.md`).
 */
const PUBLIC_ENV = /\bNEXT_PUBLIC_[A-Z0-9_]+\b/g;
const PENDING_INTEGRATION = new Set(["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"]);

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

describe("no per-Installation public environment variable", () => {
  it("reads no NEXT_PUBLIC_* value in shipped source except the pending Stripe key", () => {
    const offenders = SOURCE_FILES.flatMap((file) => {
      const source = readFileSync(file, "utf8");
      const names = new Set(source.match(PUBLIC_ENV) ?? []);

      return [...names]
        .filter((name) => !PENDING_INTEGRATION.has(name))
        .map((name) => `${relative(file)}: ${name}`);
    });

    expect(offenders).toEqual([]);
  });
});
