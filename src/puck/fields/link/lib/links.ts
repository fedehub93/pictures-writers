import {
  isDynamicLinkRef,
  type DynamicLinkRef,
} from "@/shared/lib/dynamic-sources";

import {
  normalizeLinkProps,
  type LinkListItem,
  type LinkProps,
  type LinkValue,
} from "../types";

export const EMPTY_LINK: LinkProps = { type: "external", url: "" };

/** Normalize any stored link value, keeping a dynamic union intact. */
export function toLinkValue(
  link: LinkValue | null | undefined,
): LinkProps | DynamicLinkRef {
  if (isDynamicLinkRef(link)) return link;
  return normalizeLinkProps(link) ?? EMPTY_LINK;
}

/** Normalize a static link value (a dynamic union falls back to empty). */
export function toLinkProps(link: LinkValue | null | undefined): LinkProps {
  return normalizeLinkProps(link) ?? EMPTY_LINK;
}

/** The text a list row shows before the author has named the link. */
export const UNTITLED_LINK_LABEL = "Untitled";

/**
 * One empty row of the footer links dialog.
 *
 * The link is cloned so two rows never share the object the author edits.
 */
export function createLinkListItem(): LinkListItem {
  return { link: { ...EMPTY_LINK } };
}

/**
 * The label a list row shows for a link.
 *
 * Legacy `{ label, href }` rows are read through the same normalizer the
 * dialog uses, so a document that predates the SmartLink model still reads.
 */
export function getLinkListItemLabel(item: LinkListItem): string {
  const link = item.link;
  const label = isDynamicLinkRef(link)
    ? link.label
    : normalizeLinkProps(link)?.label;
  return label?.trim() || UNTITLED_LINK_LABEL;
}
