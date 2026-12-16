import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * Guard against a document fixture drifting back to the retired top-level
 * style props. The style base migration tests and the rejection tests name the
 * legacy keys on purpose; every other Puck document fixture must store styles
 * under `styles.base`.
 */
const LEGACY_STYLE_KEYS = new Set([
  "layout",
  "size",
  "spacing",
  "typography",
  "decoration",
]);

const ALLOWED_LEGACY_FIXTURE_FILES = new Set([
  // These tests assert that the legacy keys are rejected on purpose.
  "src/puck/__tests__/brand-server.test.tsx",
  "src/puck/__tests__/copyright-server.test.tsx",
  "src/puck/__tests__/css-id.test.ts",
  "src/puck/__tests__/navbar-server.test.tsx",
  "src/puck/__tests__/style-base-fields.test.tsx",
  "src/puck/__tests__/style-tree.test.tsx",
]);

const LEGACY_FIXTURE_DIRECTORIES = ["src/puck/migrations/"];

type FixtureFinding = {
  file: string;
  line: number;
  key: string;
  owner: string;
};

function readPropertyName(name: ts.PropertyName): string | undefined {
  if (
    ts.isIdentifier(name) ||
    ts.isStringLiteral(name) ||
    ts.isNoSubstitutionTemplateLiteral(name)
  ) {
    return name.text;
  }

  return undefined;
}

function directProperties(
  object: ts.ObjectLiteralExpression,
): Map<string, ts.Expression | true> {
  const properties = new Map<string, ts.Expression | true>();

  for (const property of object.properties) {
    if (ts.isPropertyAssignment(property) || ts.isMethodDeclaration(property)) {
      const name = readPropertyName(property.name);
      if (name) {
        properties.set(
          name,
          ts.isPropertyAssignment(property) ? property.initializer : true,
        );
      }
    } else if (ts.isShorthandPropertyAssignment(property)) {
      properties.set(property.name.text, true);
    }
  }

  return properties;
}

function legacyKeysOf(
  object: ts.ObjectLiteralExpression,
  sourceFile: ts.SourceFile,
  owner: string,
  findings: FixtureFinding[],
  file: string,
): void {
  for (const property of object.properties) {
    let name: string | undefined;
    let value: ts.Expression | undefined;

    if (ts.isPropertyAssignment(property)) {
      name = readPropertyName(property.name);
      value = property.initializer;
    } else if (ts.isMethodDeclaration(property)) {
      name = readPropertyName(property.name);
    } else if (ts.isShorthandPropertyAssignment(property)) {
      name = property.name.text;
    }

    if (!name || !LEGACY_STYLE_KEYS.has(name)) continue;

    // NavbarBlock's `content.layout` is a component content prop stored flat
    // before its own content migration, not a style group.
    if (
      name === "layout" &&
      value &&
      (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value))
    ) {
      continue;
    }

    const position = sourceFile.getLineAndCharacterOfPosition(
      property.getStart(sourceFile),
    );

    findings.push({
      file,
      line: position.line + 1,
      key: name,
      owner,
    });
  }
}

/**
 * Walk one parsed source file and collect top-level legacy style props on Puck
 * document roots or blocks. Nested `styles.base` keys are grouped under
 * `styles`, so they are never inspected as legacy props.
 */
function findLegacyStyleFixtures(
  file: string,
  sourceText: string,
): FixtureFinding[] {
  const sourceFile = ts.createSourceFile(
    file,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const findings: FixtureFinding[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node)) {
      const properties = directProperties(node);
      const type = properties.get("type");
      const props = properties.get("props");

      if (typeof type === "object" && ts.isStringLiteralLike(type)) {
        if (props && typeof props === "object" && ts.isObjectLiteralExpression(props)) {
          legacyKeysOf(props, sourceFile, `block ${type.text}`, findings, file);
        }
      }

      const root = properties.get("root");
      if (root && typeof root === "object" && ts.isObjectLiteralExpression(root)) {
        const rootProps = directProperties(root).get("props");
        const propsObject =
          rootProps && typeof rootProps === "object" && ts.isObjectLiteralExpression(rootProps)
            ? rootProps
            : root;

        legacyKeysOf(propsObject, sourceFile, "document root", findings, file);
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);

  return findings;
}

function sourceFilesUnder(directory: string): string[] {
  const files: string[] = [];

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...sourceFilesUnder(fullPath));
      continue;
    }

    if (
      !entry.isFile() ||
      entry.name.endsWith(".d.ts") ||
      !/\.(?:ts|tsx)$/.test(entry.name)
    ) {
      continue;
    }

    files.push(fullPath);
  }

  return files;
}

function toRepoPath(fullPath: string): string {
  return relative(process.cwd(), fullPath).split(sep).join("/");
}

function isExempt(repoPath: string): boolean {
  return (
    ALLOWED_LEGACY_FIXTURE_FILES.has(repoPath) ||
    LEGACY_FIXTURE_DIRECTORIES.some((directory) =>
      repoPath.startsWith(directory),
    )
  );
}

describe("Puck document fixture style shape", () => {
  it("detects legacy style props on a document fixture", () => {
    const findings = findLegacyStyleFixtures(
      "example.test.ts",
      `const data = {
        root: { props: { typography: { desktop: { fontSize: "1rem" } } } },
        content: [{ type: "Text", props: { id: "text", spacing: { desktop: { marginTop: "4px" } } } }],
      };`,
    );

    expect(findings.map((finding) => [finding.owner, finding.key])).toEqual([
      ["document root", "typography"],
      ["block Text", "spacing"],
    ]);
  });

  it("accepts the canonical styles.base shape", () => {
    const findings = findLegacyStyleFixtures(
      "example.test.ts",
      `const data = {
        root: { props: { styles: { base: { typography: {} } } } },
        content: [{ type: "Text", props: { id: "text", styles: { base: { spacing: {} } } } }],
      };`,
    );

    expect(findings).toEqual([]);
  });

  it("finds no legacy top-level style props in document fixtures", () => {
    const findings = [...sourceFilesUnder("src"), ...sourceFilesUnder("scripts")]
      .map(toRepoPath)
      .filter((file) => !isExempt(file))
      .flatMap((file) =>
        findLegacyStyleFixtures(file, readFileSync(file, "utf8")),
      );

    expect(findings).toEqual([]);
  });
});
