import { mergeAttributes } from "@tiptap/core";
import { Link } from "@tiptap/extension-link";
import type { DOMOutputSpec } from "@tiptap/pm/model";

import { isSafeLinkHref, SAFE_LINK_PROTOCOLS } from "@/shared/lib/safe-url";

/**
 * Protocols the inline link mark is allowed to produce.
 *
 * TipTap's `protocols` option only *adds* to its built-in list (which also
 * accepts `ftp:`, `sms:` and friends), so the mark overrides `isAllowedUri`
 * with the shared predicate to keep exactly the four safe schemes plus
 * relative references. The rule lives in `src/shared/lib/safe-url.ts` so the
 * dynamic value resolver validates links with the same semantics.
 */
export const RICH_TEXT_LINK_PROTOCOLS = SAFE_LINK_PROTOCOLS;

/** The rich text alias of the shared safe-href predicate. */
export const isSafeRichTextHref = isSafeLinkHref;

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
    if (!isSafeLinkHref(HTMLAttributes.href)) {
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
  isAllowedUri: (href) => isSafeLinkHref(href),
  HTMLAttributes: {
    target: null,
    rel: null,
    class: null,
  },
});
