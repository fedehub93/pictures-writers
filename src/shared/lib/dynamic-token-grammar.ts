import {
  isDynamicImageRef,
  isDynamicLinkRef,
} from "@/shared/lib/dynamic-sources";

/**
 * The one closed token grammar (ADR-0058): `{{ sourceKey }}` where the source
 * key uses the registry's characters. Optional whitespace inside the braces is
 * accepted; free paths, indexing and filters are not part of the vocabulary.
 */
export const DYNAMIC_TOKEN_SOURCE =
  String.raw`\{\{\s*([A-Za-z0-9_][A-Za-z0-9_.-]*)\s*\}\}`;

export function dynamicTokenRegExp(): RegExp {
  return new RegExp(DYNAMIC_TOKEN_SOURCE, "g");
}

export type DynamicTokenOccurrence = {
  /** The matched text, braces and surrounding whitespace included. */
  raw: string;
  key: string;
  index: number;
  end: number;
  /** `\{{` is reserved escape syntax: it stays literal and never resolves. */
  escaped: boolean;
};

/** Every token occurrence in a string, including escaped ones. */
export function findDynamicTokens(text: string): DynamicTokenOccurrence[] {
  const found: DynamicTokenOccurrence[] = [];

  for (const match of text.matchAll(dynamicTokenRegExp())) {
    const index = match.index ?? 0;
    const raw = match[0];

    found.push({
      raw,
      key: match[1]!,
      index,
      end: index + raw.length,
      escaped: index > 0 && text[index - 1] === "\\",
    });
  }

  return found;
}

/** How a source key is written in text and in warning copy. */
export function formatDynamicTokenReference(key: string): string {
  return `{{ ${key} }}`;
}

export type OpenDynamicTokenFragment = {
  /** Index of the opening `{{` in the text before the caret. */
  start: number;
  /** What the author has typed after `{{`, trimmed. */
  query: string;
};

/**
 * Detect an unclosed `{{ ...` fragment immediately before the caret. Both the
 * sidebar text field and the Content field use this one rule for their `{{`
 * typeahead triggers; `\{{` escapes, stray braces and tokens the caret is
 * already inside are ignored.
 */
export function findOpenDynamicTokenFragment(
  textBeforeCaret: string,
  textAfterCaret = "",
): OpenDynamicTokenFragment | null {
  const start = textBeforeCaret.lastIndexOf("{{");
  if (start === -1) return null;
  if (start > 0 && textBeforeCaret[start - 1] === "\\") return null;

  const fragment = textBeforeCaret.slice(start + 2);
  if (fragment.includes("{") || fragment.includes("}")) return null;

  // A closing `}}` after the caret, before any new `{{` or line break, means
  // the caret is inside an already-complete token: clicking a chip to edit it
  // must not open the typeahead and steal focus from the field.
  const after = textAfterCaret.slice(0, 200);
  const closing = after.indexOf("}}");
  if (closing !== -1) {
    const nextOpen = after.indexOf("{{");
    const lineBreak = after.indexOf("\n");
    const insideClosedToken =
      (nextOpen === -1 || closing < nextOpen) &&
      (lineBreak === -1 || closing < lineBreak);
    if (insideClosedToken) return null;
  }

  return { start, query: fragment.trim() };
}

/** Recognized tokens in a string, in occurrence order. */
export function recognizedTokenKeys(
  text: string,
  knownKeys: ReadonlySet<string>,
): string[] {
  return findDynamicTokens(text)
    .filter((token) => !token.escaped && knownKeys.has(token.key))
    .map((token) => token.key);
}

/** Unrecognized token keys in a string, unique and in occurrence order. */
export function findUnknownDynamicTokensInText(
  text: string,
  knownKeys: ReadonlySet<string>,
): string[] {
  const unknown: string[] = [];
  const seen = new Set<string>();

  for (const token of findDynamicTokens(text)) {
    if (token.escaped || knownKeys.has(token.key)) continue;
    if (seen.has(token.key)) continue;
    seen.add(token.key);
    unknown.push(token.key);
  }

  return unknown;
}

/**
 * Every token key a value uses that is outside the closed registry, unique and
 * in walk order. Walks plain document data (strings, arrays, objects) and the
 * whole-value image/link unions, whose `sourceKey` is the same closed-vocabulary
 * reference as a text token. Used by the save-time non-blocking warning.
 */
export function findUnknownDynamicTokensInValue(
  value: unknown,
  knownKeys: ReadonlySet<string>,
): string[] {
  const unknown: string[] = [];
  const seen = new Set<string>();
  const visited = new Set<object>();

  const record = (key: string) => {
    if (knownKeys.has(key) || seen.has(key)) return;
    seen.add(key);
    unknown.push(key);
  };

  const walk = (node: unknown): void => {
    if (typeof node === "string") {
      for (const token of findDynamicTokens(node)) {
        if (!token.escaped) record(token.key);
      }
      return;
    }

    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }

    if (typeof node !== "object" || node === null) return;
    if (visited.has(node)) return;
    visited.add(node);

    if (isDynamicImageRef(node) || isDynamicLinkRef(node)) {
      record(node.sourceKey);
    }

    for (const child of Object.values(node)) walk(child);
  };

  walk(value);
  return unknown;
}

/**
 * Replace every recognized token with the preview value of its source, leaving
 * unknown tokens and `\{{` escapes exactly as written. Preview-only: the
 * published resolver remains the single source of truth for HTML escaping.
 */
export function resolveDynamicTokensWithPreviews(
  text: string,
  previews: ReadonlyMap<string, string>,
): string {
  return text.replace(dynamicTokenRegExp(), (raw, key: string, offset: number) => {
    if (offset > 0 && text[offset - 1] === "\\") return raw;
    const preview = previews.get(key);
    return preview === undefined ? raw : preview;
  });
}
