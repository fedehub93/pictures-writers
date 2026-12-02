import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");

/**
 * Any appearance of the removed storage provider in a user path. The product
 * no longer offers or recognises it, so the name, its host grammar, its token
 * and the environment variable that selected it must not come back.
 */
const PROVIDER_REFERENCE =
  /\b(?:uploadthing|@uploadthing|UPLOADTHING_TOKEN|UPLOADTHING_FILE_ORIGIN|UPLOADTHING_FILE_PATH|UPLOADTHING_APP_PATH|MEDIA_STORAGE_DRIVER)\b/i;
const PROVIDER_HOST_GRAMMAR = /(?:\.ufs\.sh|utfs\.io)/i;

function collectSource(directory: string): string[] {
  if (!existsSync(directory)) return [];

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) return collectSource(entryPath);
    if (!/\.(?:ts|tsx|mjs|js|yml|yaml)$/.test(entry.name)) return [];
    if (
      entry.name.includes(".test.") ||
      entryPath.includes(`${path.sep}__tests__${path.sep}`)
    ) {
      return [];
    }

    return [entryPath];
  });
}

/**
 * Every shipped script, workflow and source file. A provider reference in a
 * deployment workflow or a maintenance script is just as much a reappearance
 * as one in a route handler.
 */
const SOURCE_FILES = [
  ...collectSource(SRC),
  ...collectSource(path.join(ROOT, "scripts")),
  ...collectSource(path.join(ROOT, ".github", "workflows")),
];

function relative(file: string): string {
  return path.relative(ROOT, file);
}

describe("no storage provider in a user path", () => {
  it("names the provider nowhere in the shipped source", () => {
    const offenders = SOURCE_FILES.filter((file) => {
      const source = readFileSync(file, "utf8");
      return (
        PROVIDER_REFERENCE.test(source) ||
        PROVIDER_HOST_GRAMMAR.test(source)
      );
    }).map(relative);

    expect(offenders).toEqual([]);
  });

  it("has no provider driver module or file-router route", () => {
    expect(
      existsSync(
        path.join(SRC, "modules/media/server/storage/uploadthing.ts"),
      ),
    ).toBe(false);
    expect(existsSync(path.join(SRC, "app/api/uploadthing"))).toBe(false);
  });

  it("declares no provider dependency", () => {
    const pkg = JSON.parse(
      readFileSync(path.join(ROOT, "package.json"), "utf8"),
    );
    const lock = readFileSync(path.join(ROOT, "package-lock.json"), "utf8");

    expect(pkg.dependencies?.uploadthing).toBeUndefined();
    expect(pkg.devDependencies?.uploadthing).toBeUndefined();
    expect(pkg.dependencies?.["@uploadthing/react"]).toBeUndefined();
    expect(pkg.devDependencies?.["@uploadthing/react"]).toBeUndefined();
    expect(lock).not.toMatch(/"node_modules\/uploadthing"/);
    expect(lock).not.toMatch(/"node_modules\/@uploadthing\//);
  });

  it("configures no build-time legacy asset rewrite", () => {
    const config = readFileSync(path.join(ROOT, "next.config.mjs"), "utf8");

    expect(config).not.toMatch(/rewrites\s*\(/);
    expect(config).not.toMatch(/["'`]\/assets\//);
  });
});
