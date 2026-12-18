import { mergeAttributes } from "@tiptap/core";
import { Link } from "@tiptap/extension-link";
import type { DOMOutputSpec } from "@tiptap/pm/model";

/**
 * Protocols the inline link mark is allowed to produce.
 *
 * Relative URLs (`/blog/`, `#section`) are still valid: they carry no scheme,
 * so they never reach the protocol check. Anything else, such as `javascript:`
 * or `data:`, stays plain text instead of becoming an anchor.
 */
export const RICH_TEXT_LINK_PROTOCOLS = [
  "http",
  "https",
  "mailto",
  "tel",
] as const;

const ALLOWED_SCHEME_PATTERN = new RegExp(
  `^(?:${RICH_TEXT_LINK_PROTOCOLS.join("|")}):`,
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
 * Strict href allow-list for the rich text link mark.
 *
 * TipTap's `protocols` option only *adds* to its built-in list (which also
 * accepts `ftp:`, `sms:` and friends), so the mark overrides `isAllowedUri`
 * with this predicate to keep exactly the four safe schemes plus relative
 * references. The browser's URL parser strips leading C0 controls/space and
 * treats `\` as `/` for special URLs, so the check rejects control
 * characters outright, trims surrounding whitespace before matching, and
 * rejects protocol-relative `//host` references (external links must name
 * their scheme). Anything else, such as `javascript:` or `data:`, stays
 * plain text instead of becoming an anchor.
 */
export const isSafeRichTextHref = (href: unknown): boolean => {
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
};

/**
 * Link mark shared by the Puck rich text editor and the public render config.
 *
 * `HTMLAttributes` clears TipTap's default `target="_blank"` and
 * `rel="noopener noreferrer nofollow"` (null overrides the value `configure`
 * deep-merges): the anchor only carries the attributes the author actually
 * wrote. Leaving the defaults in place would make the canvas and the public
 * site disagree, and would add a `target` the author never chose.
 */
export const RichTextLinkMark = Link.extend({
  renderHTML({ HTMLAttributes }): DOMOutputSpec {
    // A mark that slipped into stored JSON with a disallowed href must not
    // become an anchor on the public site. Keep its text, drop the link.
    if (!isSafeRichTextHref(HTMLAttributes.href)) {
      return ["span", 0];
    }

    // Stored JSON may carry a `class` the author never chose; drop it so the
    // link cannot borrow arbitrary site stylesheet hooks.
    const { class: _class, ...attributes } = HTMLAttributes;

    return [
      "a",
      mergeAttributes(this.options.HTMLAttributes, attributes),
      0,
    ];
  },
}).configure({
  openOnClick: false,
  enableClickSelection: false,
  protocols: [...RICH_TEXT_LINK_PROTOCOLS],
  isAllowedUri: (href) => isSafeRichTextHref(href),
  HTMLAttributes: {
    target: null,
    rel: null,
    class: null,
  },
});
