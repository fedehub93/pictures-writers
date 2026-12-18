"use client";
import "client-only";

const TITLE = "Nested link";
const MESSAGE =
  "A link inside a linked Container is a nested link. Browsers may break the published markup; editing is not blocked and the page still renders as authored.";

/**
 * The editor-only warning shown on an anchored Container whose subtree contains
 * another anchor.
 *
 * This component is rendered by the Container's editor-only inline link
 * section; the shared render path never imports it, so the warning cannot add
 * markup, attributes, classes or copy to a published page.
 */
export const NestedLinkWarning = () => (
  <div
    role="alert"
    data-puck-nested-link-warning=""
    className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-muted-foreground"
  >
    <p className="font-medium text-foreground">{TITLE}</p>
    <p className="mt-1">{MESSAGE}</p>
  </div>
);
