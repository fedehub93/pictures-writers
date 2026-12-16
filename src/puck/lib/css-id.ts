/**
 * The CSS ID an author can give a block from its Layout field.
 *
 * The value is not responsive: it lives beside the desktop/tablet/mobile
 * entries of the Layout value, because an element's identity must not change
 * with the viewport. It is normalized here, at both boundaries — the editor
 * control and the render — so a hand-edited document cannot emit an invalid
 * HTML id either.
 */

/** Longest fragment the field accepts. Comfortably below any practical limit. */
export const CSS_ID_MAX_LENGTH = 64;

/**
 * Normalize an authored CSS ID to a safe fragment.
 *
 * The leading `#` is a convenience the author may type (the helper shows it
 * back), so it is removed rather than stored. The remaining value is
 * lowercased, keeps only letters, digits and hyphens, must start with a
 * letter, and is capped at {@link CSS_ID_MAX_LENGTH}. An empty or invalid
 * result means "no CSS ID": the block emits no attribute.
 *
 * A leading digit or hyphen is rejected rather than stripped: silently turning
 * `2faq` into `#faq` would point the author's link at a fragment they did not
 * write.
 */
export function normalizeCssId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;

  const fragment = value
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "");

  if (!/^[a-z]/.test(fragment)) return undefined;

  return fragment.slice(0, CSS_ID_MAX_LENGTH);
}

/** Read the CSS ID out of a Layout value, ignoring malformed stored values. */
export function getLayoutCssId(layout: object | undefined): string | undefined {
  return normalizeCssId((layout as { cssId?: unknown } | undefined)?.cssId);
}

/** The message both the Page and the Site region save boundaries surface. */
export function formatDuplicateCssIdMessage(id: string): string {
  return `Il CSS ID "#${id}" è usato da più di un blocco: ogni blocco deve avere un ID unico.`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Find a CSS ID used by more than one block in a Puck document.
 *
 * Only a block's Layout value counts, because that is the only place the
 * render reads it from: a `cssId` nested inside a breakpoint, or beside the
 * layout, is not an anchor and must not make a document unsaveable. The walk
 * is value-based so nested slots and zones are covered without listing them.
 * Values are normalized first: `#Testimonials` and `testimonials` target the
 * same element, so they are the same duplicate. Returns the duplicated
 * fragment, or `undefined` when every authored ID is unique.
 */
export function findDuplicateCssId(data: unknown): string | undefined {
  const seen = new Set<string>();
  let duplicate: string | undefined;

  const visit = (node: unknown): void => {
    if (duplicate !== undefined || node == null) return;

    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }

    if (!isPlainObject(node)) return;

    const props = node.props;

    if (typeof node.type === "string" && isPlainObject(props)) {
      const canonicalStyles = props.styles;
      const canonicalBase =
        isPlainObject(canonicalStyles) && isPlainObject(canonicalStyles.base)
          ? canonicalStyles.base
          : undefined;
      const layout =
        canonicalBase?.layout !== undefined
          ? canonicalBase.layout
          : props.layout;
      const id = isPlainObject(layout)
        ? normalizeCssId(layout.cssId)
        : undefined;

      if (id) {
        if (seen.has(id)) {
          duplicate = id;
          return;
        }
        seen.add(id);
      }
    }

    for (const value of Object.values(node)) visit(value);
  };

  visit(data);

  return duplicate;
}
