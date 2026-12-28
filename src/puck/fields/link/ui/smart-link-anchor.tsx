"use client";

import "client-only";

import type { ComponentPropsWithoutRef, MouseEvent, ReactNode, Ref } from "react";
import type { Route } from "next";
import Link from "next/link";

import {
  getRepeatedFragment,
  scrollToFragment,
} from "../lib/fragment-link";

/**
 * The `next/link` branch of `InlineSmartLink`.
 *
 * A full URL can still name the current document with a fragment (`/#section`
 * or the page's absolute URL). Next renders that through `next/link`, whose
 * router swallows a click on the hash already in the address (vercel/next.js#88986);
 * for that exact repeat click this client boundary scrolls to the fragment
 * itself, while every other destination and hash change keeps Next's routing.
 *
 * It stays a separate component because a click handler cannot cross the
 * server-to-client boundary: a server-rendered Smart link has no `onClick`
 * and cannot receive one from its server parent.
 */
export const SmartLinkAnchor = ({
  href,
  linkRef,
  children,
  onClick,
  ...rest
}: Omit<ComponentPropsWithoutRef<"a">, "href" | "children"> & {
  href: string;
  linkRef?: Ref<HTMLAnchorElement>;
  children?: ReactNode;
}) => {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);

    const target = event.currentTarget.getAttribute("target");
    if (
      event.defaultPrevented ||
      (target && target !== "_self") ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const fragment = getRepeatedFragment(href, window.location);
    if (!fragment) return;

    event.preventDefault();
    scrollToFragment(fragment);
  };

  return (
    <Link
      {...rest}
      href={href as Route}
      onClick={handleClick}
      // SmartLink anchors keep prefetch off: the destination is stored
      // abstractly and resolved server-side, so this is the per-link
      // opt-out ADR-0028 allows (Button, Navbar, footer links and an
      // anchored Container share it through this one component).
      prefetch={false}
      ref={linkRef}
    >
      {children}
    </Link>
  );
};
