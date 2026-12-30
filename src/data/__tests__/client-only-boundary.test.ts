import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const BASELINE_FILE = path.join(
  ROOT,
  "src/data/__tests__/client-only-baseline.json",
);

/**
 * Interactive components import `"client-only"` beside their `"use client"`
 * directive (AGENTS.md > Code Conventions > Components). The vendored
 * primitives in `src/shared/ui/` are the one exception. The baseline records
 * the pre-existing offenders so the guard fails only on a new one; fixing a
 * file means removing its line from the baseline.
 */
const USE_CLIENT_DIRECTIVE = /^\s*["']use client["'];?\s*$/m;
const CLIENT_ONLY_IMPORT = /^\s*import\s+["']client-only["'];?\s*$/m;

function collectSource(directory: string): string[] {
  if (!existsSync(directory)) return [];

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) return collectSource(entryPath);
    if (!/\.(?:ts|tsx)$/.test(entry.name)) return [];
    if (
      entry.name.includes(".test.") ||
      entryPath.includes(`${path.sep}__tests__${path.sep}`)
    ) {
      return [];
    }

    return [entryPath];
  });
}

function relative(file: string): string {
  return path.relative(ROOT, file).split(path.sep).join("/");
}

const SOURCE_FILES = collectSource(path.join(ROOT, "src")).filter(
  (file) => !relative(file).startsWith("src/shared/ui/"),
);

const BASELINE = new Set<string>(
  JSON.parse(readFileSync(BASELINE_FILE, "utf8")) as string[],
);

function offensesIn(file: string): boolean {
  const source = readFileSync(file, "utf8");

  return (
    USE_CLIENT_DIRECTIVE.test(source) && !CLIENT_ONLY_IMPORT.test(source)
  );
}

const OFFENDERS = SOURCE_FILES.filter(offensesIn).map(relative).sort();

describe("client-only boundary", () => {
  it("every new interactive component imports client-only", () => {
    const newOffenders = OFFENDERS.filter((file) => !BASELINE.has(file));

    expect(newOffenders).toEqual([]);
  });

  it("keeps the baseline free of fixed files", () => {
    const current = new Set(OFFENDERS);
    const fixed = [...BASELINE].filter((file) => !current.has(file)).sort();

    expect(fixed).toEqual([]);
  });

  it("catches a missing import on a synthetic source", () => {
    const source = '"use client";\n\nexport function NewComponent() {}\n';
    const fixed = '"use client";\n\nimport "client-only";\n';

    expect(
      USE_CLIENT_DIRECTIVE.test(source) && !CLIENT_ONLY_IMPORT.test(source),
    ).toBe(true);
    expect(
      USE_CLIENT_DIRECTIVE.test(fixed) && !CLIENT_ONLY_IMPORT.test(fixed),
    ).toBe(false);
  });
});
