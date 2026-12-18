"use client";
import "client-only";

import { createUsePuck } from "@puckeditor/core";

import {
  hasDescendantAnchor,
  linkHasResolvableTarget,
} from "@/puck/editor/nested-links";
import { NestedLinkWarning } from "@/puck/editor/nested-link-warning";
import { EMPTY_LINK } from "@/puck/fields/link/lib/links";
import { LinkView } from "@/puck/fields/link/ui/view/link-view";
import {
  normalizeLinkProps,
  type LegacyLinkProps,
  type LinkProps,
} from "@/puck/fields/link/types";
import { getLayoutHtmlTag } from "@/puck/lib/html-tag";

import type { ContainerBlockProps } from "../types";

const usePuck = createUsePuck();

type SelectedContainerProps = {
  id?: string;
  link?: unknown;
  items?: unknown;
  styles?: ContainerBlockProps["styles"];
};

/**
 * The Container's whole-block Smart link, rendered inline inside its Layout
 * group directly under the HTML tag select while the tag is `a`. The value
 * stays a sparse top-level `link` prop on the Container; the editor reads the
 * selected item and writes it back with Puck's replace action, so the panel
 * keeps using the shared link control without a separate accordion.
 */
export const ContainerLinkEditor = () => {
  const selectedItem = usePuck((state) => state.selectedItem);
  const dispatch = usePuck((state) => state.dispatch);
  const getSelectorForId = usePuck((state) => state.getSelectorForId);
  const props = selectedItem?.props as SelectedContainerProps | undefined;

  if (!selectedItem || getLayoutHtmlTag(props?.styles?.base?.layout) !== "a") {
    return null;
  }

  const link =
    normalizeLinkProps(
      props?.link as LinkProps | LegacyLinkProps | null | undefined,
    ) ?? EMPTY_LINK;
  const hasNestedLink =
    linkHasResolvableTarget(props?.link) &&
    hasDescendantAnchor(props?.items);

  const updateLink = (next: LinkProps) => {
    const id = props?.id;
    if (typeof id !== "string") return;

    const selector = getSelectorForId(id);
    if (!selector) return;

    dispatch({
      type: "replace",
      destinationIndex: selector.index,
      destinationZone: selector.zone,
      data: {
        ...selectedItem,
        props: { ...selectedItem.props, link: next },
      },
    });
  };

  return (
    <div className="flex flex-col gap-y-3">
      <LinkView
        state={link}
        onUpdate={updateLink}
        showLabel={false}
        className="gap-y-3 p-0"
      />
      {hasNestedLink ? <NestedLinkWarning /> : null}
    </div>
  );
};
