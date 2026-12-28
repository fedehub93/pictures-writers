import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

/**
 * The first Installation's brand is data, not code (installation-image, ticket
 * 11): the site name comes from `Settings`, the logo from the media library,
 * the redirects from the proxy. A brand string back in shipped source, the
 * schema, the public directory or the Next config would ship one customer's
 * identity inside the image every Installation runs.
 *
 * The brand is the spaced name ("Pictures Writers") and the concatenated
 * domain form ("pictureswriters", as in `mail.pictureswriters.com`); the
 * pattern accepts any whitespace between the two words, including none, so
 * "PicturesWriters" is caught too. The hyphenated and underscored repository
 * identifier ("pictures-writers", "pictures_writers_agent") is the platform's
 * own name — the GitHub remote and the release image keep it — and stays
 * allowed.
 */
const BRAND = /pictures\s*writers/i;

/**
 * Tags are stripped before matching, so a brand name split by markup
 * (`Pictures <span className="…">Writers</span>`) is caught the same as the
 * plain text.
 */
const MARKUP_TAG = /<[^>]+>/g;

/** Migrations are immutable history, so the scan starts from an allowlist. */
const MIGRATION_ALLOWLIST = new Set(
  [
    "prisma/migrations/20261211140000_add_site_identity/migration.sql",
  ].map((file) => file.replaceAll("/", path.sep)),
);

/**
 * Text formats a brand string can hide in. Binary assets are matched by file
 * name only; their bytes are not meaningful text.
 */
const TEXT_EXTENSIONS = new Set([
  ".svg",
  ".txt",
  ".xml",
  ".json",
  ".webmanifest",
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".ts",
]);

function stripMarkup(source: string): string {
  return source.replace(MARKUP_TAG, " ");
}

function carriesBrand(source: string): boolean {
  return BRAND.test(stripMarkup(source));
}

function collectFiles(directory: string, extensions?: Set<string>): string[] {
  if (!existsSync(directory)) return [];

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) return collectFiles(entryPath, extensions);
    if (extensions && !extensions.has(path.extname(entry.name))) return [];

    return [entryPath];
  });
}

function collectSource(directory: string): string[] {
  if (!existsSync(directory)) return [];

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) return collectSource(entryPath);
    if (!/\.(?:ts|tsx|mjs|js|cjs|yml|yaml|sh|sql|prisma)$/.test(entry.name)) {
      return [];
    }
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
  ...collectSource(path.join(ROOT, "tests")),
  ...collectSource(path.join(ROOT, ".github", "workflows")),
  ...collectSource(path.join(ROOT, "prisma")),
  path.join(ROOT, "Dockerfile"),
  path.join(ROOT, "docker-compose.yml"),
  path.join(ROOT, "installation.env.example"),
  path.join(ROOT, "next.config.mjs"),
  path.join(ROOT, "eslint.config.mjs"),
  path.join(ROOT, "vitest.config.ts"),
  path.join(ROOT, "package.json"),
]
  .filter(existsSync)
  .filter((file) => !MIGRATION_ALLOWLIST.has(path.relative(ROOT, file)));

const PUBLIC_DIRECTORY = path.join(ROOT, "public");

/** Every file in `public/`: the brand can hide in a file name as much as in text. */
const PUBLIC_FILES = collectFiles(PUBLIC_DIRECTORY);

function relative(file: string): string {
  return path.relative(ROOT, file);
}

describe("no brand in the shipped artifact", () => {
  it("carries no brand string in source, schema or config", () => {
    const offenders = SOURCE_FILES.filter((file) =>
      carriesBrand(readFileSync(file, "utf8")),
    ).map(relative);

    expect(offenders).toEqual([]);
  });

  it("carries no brand string or file name in the public directory", () => {
    const offenders = PUBLIC_FILES.flatMap((file) => {
      const name = relative(file);
      if (carriesBrand(name)) return [name];

      return TEXT_EXTENSIONS.has(path.extname(file)) &&
        carriesBrand(readFileSync(file, "utf8"))
        ? [name]
        : [];
    });

    expect(offenders).toEqual([]);
  });

  it("keeps scanning the public directory even when it holds only assets", () => {
    // A deleted `public/` (or one reduced to a `.gitkeep`) must not turn the
    // previous test into a silent pass: the directory is part of the contract.
    expect(existsSync(PUBLIC_DIRECTORY)).toBe(true);
    expect(statSync(PUBLIC_DIRECTORY).isDirectory()).toBe(true);
  });

  it("catches every form of the brand, and not the repository identifier", () => {
    const brandForms = [
      "Pictures Writers",
      "pictures writers",
      "pictureswriters",
      "PicturesWriters",
      "support@mail.pictureswriters.com",
      "Pictures <span className=\"x\">Writers</span>",
    ];

    for (const form of brandForms) {
      expect(carriesBrand(form)).toBe(true);
    }

    const platformIdentifiers = [
      "pictures-writers",
      "pictures_writers_agent",
      "ghcr.io/fedehub93/pictures-writers",
    ];

    for (const identifier of platformIdentifiers) {
      expect(carriesBrand(identifier)).toBe(false);
    }
  });
});
