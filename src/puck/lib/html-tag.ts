/**
 * The HTML tag an author can give a Container from its Layout field.
 *
 * The value is not responsive: it lives beside `cssId` at the top level of the
 * Layout value, because a block's root element must not change with the
 * viewport. It is a closed union normalized here, at both boundaries — the
 * editor control and the render — so a hand-edited or future document cannot
 * emit an arbitrary tag.
 */

/** The tags the Container root may become. `div` is the native default. */
export const HTML_TAGS = [
  "div",
  "section",
  "article",
  "aside",
  "header",
  "footer",
  "main",
  "nav",
  "a",
] as const;

export type HtmlTag = (typeof HTML_TAGS)[number];

/** The native root every absent, default or unknown choice resolves to. */
export const DEFAULT_HTML_TAG: HtmlTag = "div";

/**
 * The value the panel offers and the Layout value accepts. `"default"` is the
 * explicit "use the native div" choice and is never stored: sparse storage
 * keeps only an explicit non-default tag.
 */
export type HtmlTagChoice = "default" | HtmlTag;

const HTML_TAG_SET: ReadonlySet<string> = new Set(HTML_TAGS);

/**
 * Read a stored/selected HTML tag, accepting only an explicit non-default
 * member of the closed union. Absent, `"default"` and unknown values all mean
 * "no explicit tag" and return `undefined`.
 */
export function parseHtmlTagChoice(value: unknown): HtmlTag | undefined {
  if (typeof value !== "string" || value === "default") return undefined;

  return HTML_TAG_SET.has(value) ? (value as HtmlTag) : undefined;
}

/** Read the HTML tag out of a Layout value, falling back to the native `div`. */
export function getLayoutHtmlTag(layout: object | undefined): HtmlTag {
  return (
    parseHtmlTagChoice(
      (layout as { htmlTag?: unknown } | undefined)?.htmlTag,
    ) ?? DEFAULT_HTML_TAG
  );
}
