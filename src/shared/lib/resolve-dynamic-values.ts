import { isSmartLink } from "@/puck/fields/link/types";

import { DYNAMIC_TOKEN_SOURCE } from "@/shared/lib/dynamic-token-grammar";
import {
  isDynamicImageRef,
  isDynamicLinkRef,
  isDynamicSourceValue,
  normalizeDynamicImage,
  normalizeDynamicUrl,
  type DynamicImageRef,
  type DynamicLinkRef,
  type DynamicSources,
  type DynamicSourceValue,
} from "@/shared/lib/dynamic-sources";

/**
 * The pure resolver over (document, sources map) → resolved document
 * (ADR-0058/0059).
 *
 * One value-based recursive walk, on the `resolveSmartLinksInPuckData`
 * precedent, resolves both stored forms:
 *
 * - a token `{{ sourceKey }}` inside a plain string prop becomes text (an
 *   exact single token yields the source's typed value); inside the HTML of a
 *   Content field it becomes text escaped by the escaper the registry fixed
 *   for that source (ADR-0041: the editor's Content fields are the `text`
 *   prop of Text and Heading and the `content` prop of the Newsletter block);
 * - a whole-value dynamic image or link union becomes the typed value the
 *   consuming block renders.
 *
 * The grammar is closed: only keys present in the sources map resolve, with no
 * free paths, indexing or filters. Anything else — mistyped, pasted from
 * another context, retired — stays the literal text it is. `\{{` is reserved
 * for a future escape syntax and stays literal too. Static Smart-link targets
 * stay whole-value: only their label is a text field. The function owns no IO
 * and reads no database: the public pass and the canvas call the same code.
 */

/** `{{ sourceKey }}`; keys are registry keys (letters, digits, `_`, `.`, `-`). */
const TOKEN_PATTERN = new RegExp(DYNAMIC_TOKEN_SOURCE, "g");

/**
 * The prop names of the editor's inline Tiptap Content fields (ADR-0041):
 * Text and Heading store their authored HTML in `text`, the Newsletter block
 * stores its copy in `content`. No other block stores a plain string in either
 * prop. Keeping the field identity here — rather than sniffing markup — means
 * a plain prop that happens to contain `<tag>`-looking text is still
 * interpolated as text.
 */
const CONTENT_FIELD_PROP_NAMES: ReadonlySet<string> = new Set([
  "text",
  "content",
]);

export function resolveDynamicValuesInPuckData<T>(
  puckData: T,
  sources: DynamicSources,
): T {
  const data = structuredClone(puckData);
  return resolveNode(data, sources, false) as T;
}


function resolveNode(
  node: unknown,
  sources: DynamicSources,
  isContentHtml: boolean,
): unknown {
  if (typeof node === "string") {
    if (!node.includes("{{")) return node;
    if (isContentHtml) return resolveHtmlString(node, sources);
    return resolvePlainString(node, sources);
  }

  if (Array.isArray(node)) {
    for (let index = 0; index < node.length; index += 1) {
      node[index] = resolveNode(node[index], sources, false);
    }
    return node;
  }

  if (!isPlainObject(node)) return node;

  // Whole-value unions are recognized before the generic object walk: their
  // extra fields (label, stray properties) must not be resolved as free text
  // or survive into the resolved value.
  if (isDynamicImageRef(node)) return resolveImageUnion(node, sources);
  if (isDynamicLinkRef(node)) return resolveLinkUnion(node, sources);

  // A static Smart link's target stays whole-value; only its label is text
  // (ADR-0058). Resolved and legacy link shapes (`{ label, href }`) keep the
  // same protection so an already-resolved href is never interpolated either.
  if (isLinkObject(node)) {
    if (typeof node.label === "string") {
      node.label = resolveTokensInText(node.label, sources);
    }
    return node;
  }

  for (const [key, value] of Object.entries(node)) {
    node[key] = resolveNode(
      value,
      sources,
      typeof value === "string" && CONTENT_FIELD_PROP_NAMES.has(key),
    );
  }

  return node;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLinkObject(node: Record<string, unknown>): boolean {
  if (isSmartLink(node)) return true;

  return (
    typeof node.href === "string" &&
    ("label" in node || "openInNewTab" in node)
  );
}

/** Only own properties of the sources map are sources; prototype keys are not. */
function getSource(
  sources: DynamicSources,
  key: string,
): DynamicSourceValue | null {
  if (!Object.prototype.hasOwnProperty.call(sources, key)) return null;

  const candidate: unknown = (sources as Record<string, unknown>)[key];
  return isDynamicSourceValue(candidate) ? candidate : null;
}

/** How a source renders inside plain text (React escapes it at render). */
function sourceText(source: DynamicSourceValue): string {
  switch (source.category) {
    case "text":
      return source.value ?? "";
    case "url":
      return normalizeDynamicUrl(source.value) ?? "";
    case "image":
      return normalizeDynamicImage(source.value)?.src ?? "";
  }
}

/**
 * What an exact single token resolves to: the source's typed value, not its
 * text form. A source resolving to nothing is empty text (never a placeholder).
 */
function sourceTypedValue(source: DynamicSourceValue): unknown {
  if (source.category === "image") {
    return normalizeDynamicImage(source.value) ?? "";
  }

  return sourceText(source);
}

function resolvePlainString(
  value: string,
  sources: DynamicSources,
): unknown {
  const matches = Array.from(value.matchAll(TOKEN_PATTERN));

  if (matches.length === 1) {
    const match = matches[0]!;
    const offset = match.index ?? 0;
    const precededByBackslash = offset > 0 && value[offset - 1] === "\\";

    if (!precededByBackslash && match[0] === value) {
      const source = getSource(sources, match[1]!);
      if (!source) return value;
      return sourceTypedValue(source);
    }
  }

  return resolveTokensInText(value, sources);
}

/** Mixed plain string: every recognized token becomes its text; others stay literal. */
function resolveTokensInText(value: string, sources: DynamicSources): string {
  return value.replace(TOKEN_PATTERN, (match, key: string, offset: number) => {
    if (offset > 0 && value[offset - 1] === "\\") return match;

    const source = getSource(sources, key);
    if (!source) return match;

    return sourceText(source);
  });
}

/**
 * Resolve tokens inside the HTML text nodes of a stored Content field. Tags
 * are copied verbatim, so a token in an attribute is never interpolated; text
 * nodes substitute the source's already-escaped `html` form — the escaper the
 * registry fixed for that source when the sources map was built.
 */
function resolveHtmlString(value: string, sources: DynamicSources): string {
  let output = "";
  let textStart = 0;
  let index = 0;

  while (index < value.length) {
    if (value[index] === "<" && isTagStart(value, index)) {
      const tagEnd = findTagEnd(value, index);

      if (tagEnd !== -1) {
        if (index > textStart) {
          output += resolveHtmlTextNode(value.slice(textStart, index), sources);
        }

        output += value.slice(index, tagEnd + 1);
        index = tagEnd + 1;
        textStart = index;
        continue;
      }
    }

    index += 1;
  }

  if (textStart < value.length) {
    output += resolveHtmlTextNode(value.slice(textStart), sources);
  }

  return output;
}

function resolveHtmlTextNode(text: string, sources: DynamicSources): string {
  return text.replace(TOKEN_PATTERN, (match, key: string, offset: number) => {
    if (offset > 0 && text[offset - 1] === "\\") return match;

    const source = getSource(sources, key);
    if (!source) return match;

    return source.html;
  });
}

function isTagStart(html: string, index: number): boolean {
  const next = html[index + 1];
  if (!next) return false;

  if (next === "/" || next === "!" || next === "?") return true;
  return /[A-Za-z]/.test(next);
}

/** Index of the `>` closing a tag or comment, honoring quoted attribute values. */
function findTagEnd(html: string, start: number): number {
  if (html.startsWith("<!--", start)) {
    const commentEnd = html.indexOf("-->", start + 4);
    return commentEnd === -1 ? -1 : commentEnd + 2;
  }

  let quote: '"' | "'" | null = null;

  for (let index = start + 1; index < html.length; index += 1) {
    const character = html[index];

    if (quote) {
      if (character === quote) quote = null;
      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }

    if (character === ">") return index;
  }

  return -1;
}

function resolveImageUnion(
  value: DynamicImageRef,
  sources: DynamicSources,
): unknown {
  const source = getSource(sources, value.sourceKey);
  if (!source || source.category !== "image") return undefined;

  return normalizeDynamicImage(source.value) ?? undefined;
}

function resolveLinkUnion(
  value: DynamicLinkRef,
  sources: DynamicSources,
): {
  label: string | undefined;
  href: string | undefined;
  openInNewTab: boolean | undefined;
} {
  const source = getSource(sources, value.sourceKey);
  const href =
    source?.category === "url" ? normalizeDynamicUrl(source.value) : null;

  const rawLabel =
    typeof value.label === "string"
      ? resolveTokensInText(value.label, sources)
      : undefined;
  const label = rawLabel?.trim() || undefined;

  return {
    label,
    href: href ?? undefined,
    openInNewTab:
      typeof value.openInNewTab === "boolean" ? value.openInNewTab : undefined,
  };
}
