/**
 * Protocols the site allows on authored links and validated dynamic URLs.
 *
 * Relative URLs (`/blog/`, `#section`) are still valid: they carry no scheme,
 * so they never reach the protocol check. Anything else, such as `javascript:`
 * or `data:`, is rejected.
 */
export const SAFE_LINK_PROTOCOLS = ["http", "https", "mailto", "tel"] as const;

const ALLOWED_SCHEME_PATTERN = new RegExp(
  `^(?:${SAFE_LINK_PROTOCOLS.join("|")}):`,
  "i",
);

/** Any other scheme-looking prefix (`javascript:`, `data:`, `ftp:`, ...). */
const ANY_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

/**
 * ASCII C0 controls and DEL. Browsers strip leading C0 controls before
 * parsing a URL, so `\u0001javascript:` would otherwise pass a relative-URL
 * branch and still run as JavaScript. Reject them outright.
 */
const ASCII_CONTROL_PATTERN = /[\u0000-\u001F\u007F]/;

/**
 * Strict href allow-list shared by the rich text link mark and the dynamic
 * value resolver.
 *
 * The browser's URL parser strips leading C0 controls/space and treats `\` as
 * `/` for special URLs, so the check rejects control characters outright,
 * trims surrounding whitespace before matching, and rejects protocol-relative
 * `//host` references (external links must name their scheme).
 */
export function isSafeLinkHref(href: unknown): href is string {
  if (typeof href !== "string" || ASCII_CONTROL_PATTERN.test(href)) {
    return false;
  }

  const value = href.trim();
  if (value.length === 0) return false;

  if (ALLOWED_SCHEME_PATTERN.test(value)) return true;
  if (ANY_SCHEME_PATTERN.test(value)) return false;

  // Relative reference: browsers treat a leading `\` like `/` and can turn
  // `\host`, `/\host` or `\\host` into a network-path reference, so reject
  // those spellings as well as `//host`.
  if (value.startsWith("\\")) return false;

  const normalized = value.replace(/\\/g, "/");
  return !normalized.startsWith("//");
}

/**
 * An image address cannot be a `mailto:` or `tel:` link: those are valid link
 * targets but never a fetched image.
 */
export function isSafeImageSrc(src: unknown): src is string {
  if (!isSafeLinkHref(src)) return false;

  const lower = src.trim().toLowerCase();
  return !lower.startsWith("mailto:") && !lower.startsWith("tel:");
}
