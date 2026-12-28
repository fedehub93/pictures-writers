import type { CSSProperties, MouseEvent, ReactNode, Ref } from "react";

import type { BlockDragRef } from "@/puck/types";
import { getInertAnchorProps } from "@/puck/utils/inert-anchor";

import { isFragmentOnlyHref } from "../lib/fragment-link";
import {
  getLinkHref,
  getLinkOpenInNewTab,
  getLinkText,
  type LegacyLinkProps,
  type LinkProps,
} from "../types";
import { SmartLinkAnchor } from "./smart-link-anchor";

/**
 * Renders a single resolved link inline (no wrapper element).
 *
 * Broken or unresolved entity links render as plain text, matching the Link
 * block, so a footer column never shows a dead anchor. When `children` is
 * provided it replaces the link label, letting blocks that render their own
 * copy reuse the anchor/plain-text behaviour.
 *
 * `dragRef` is the editor's block-root ref: a block that renders this component
 * *is* the anchor (or the plain-text span), so the ref has to reach whichever
 * element is rendered rather than landing on a wrapper around it.
 *
 * `editing` is Puck's `isEditing`: in the canvas the anchor keeps its markup
 * and its `target`/`rel`, but the click no longer navigates, so the click
 * selects the block instead of leaving the document. The published page, the
 * interactive preview and the Draft preview pass `false` and keep every
 * default action; the Draft preview's document arrives here with its Smart
 * links already resolved against their published targets.
 */
export const InlineSmartLink = ({
  link,
  id,
  className,
  style,
  children,
  onClick,
  editing = false,
  dragRef,
  ref,
  ...rest
}: {
  link?: LinkProps | LegacyLinkProps;
  /** The owning block's CSS ID; set only by the block root. */
  id?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  /** Navigation feedback for the consumer; the canvas does not run it. */
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  /** Editor-only: cancel the navigation and keep the click for the canvas. */
  editing?: boolean;
  /** Editor-only: Puck's selection ref, attached to the rendered element. */
  dragRef?: BlockDragRef;
  /**
   * A slot that uses this component as its root element forwards its own
   * `ref` here (and may pass data attributes); both reach the anchor.
   */
  ref?: Ref<HTMLAnchorElement>;
}) => {
  if (!link) return null;

  const href = getLinkHref(link);
  const content = children ?? getLinkText(link);

  /**
   * The slot root forwards its own `ref` (the editor combines it with Puck's
   * drag ref); standalone callers pass `dragRef`. When neither exists no ref
   * is created, so the server-rendered public page never hands a function ref
   * across the client boundary.
   */
  const setRef = ref ?? dragRef ?? undefined;

  if (!content) return null;
  if (!href) {
    return (
      <span
        {...rest}
        id={id}
        className={className}
        style={style}
        onClick={editing ? undefined : onClick}
        ref={setRef as Ref<HTMLSpanElement> | undefined}
      >
        {content}
      </span>
    );
  }

  const openInNewTab = getLinkOpenInNewTab(link);
  const tabAttributes = openInNewTab
    ? { target: "_blank", rel: "noreferrer" }
    : {};

  /**
   * The canvas cancels the default action in the capture phase instead of
   * swapping the element: see `getInertAnchorProps` for why capture is not
   * an implementation detail.
   *
   * `onClick` is the consumer's navigation feedback (the mobile sheet closes
   * itself through it), so the canvas does not run it either: the editor owns
   * the click, and closing the menu would hide what is being edited.
   */
  const inertAnchorHandlers = getInertAnchorProps(editing);

  if (isFragmentOnlyHref(href)) {
    return (
      <a
        {...rest}
        id={id}
        href={href}
        className={className}
        style={style}
        onClick={editing ? undefined : onClick}
        {...inertAnchorHandlers}
        {...tabAttributes}
        ref={setRef as Ref<HTMLAnchorElement> | undefined}
      >
        {content}
      </a>
    );
  }

  return (
    <SmartLinkAnchor
      {...rest}
      href={href}
      id={id}
      className={className}
      style={style}
      onClick={editing ? undefined : onClick}
      {...inertAnchorHandlers}
      {...tabAttributes}
      linkRef={setRef as Ref<HTMLAnchorElement> | undefined}
    >
      {content}
    </SmartLinkAnchor>
  );
};
