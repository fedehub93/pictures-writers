"use client";
import "client-only";

import type { Field } from "@puckeditor/core";

const TITLE = "Nested link";
const MESSAGE =
  "A link inside a linked Container is a nested link. Browsers may break the published markup; editing is not blocked and the page still renders as authored.";

/**
 * The editor-only warning shown on an anchored Container whose subtree contains
 * another anchor.
 *
 * This field is mounted by the Container's `resolveFields` in the editor only;
 * the shared render path never imports it, so the warning cannot add markup,
 * attributes, classes or copy to a published page.
 */
export const NestedLinkWarningField: Field = {
  type: "custom",
  render: () => (
    <div
      role="alert"
      data-puck-nested-link-warning=""
      className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-muted-foreground"
    >
      <p className="font-medium text-foreground">{TITLE}</p>
      <p className="mt-1">{MESSAGE}</p>
    </div>
  ),
};
