"use client";

import { useCallback, type CSSProperties, type ReactNode } from "react";
import { useStickyBox } from "react-sticky-box";

import { cn } from "@/shared/lib/utils";

type StickyRootProps = {
  children: ReactNode;
  id?: string;
  className?: string;
  style?: CSSProperties;
  rootRef?: ((element: Element | null) => void) | null;
  /**
   * The editor canvas is a Puck iframe: react-sticky-box listens to the
   * parent window scroll there, so editing relies on the canvas-only
   * `puck-sidebar-sticky` rule in `puck-base.css` instead.
   */
  editing?: boolean;
};

/**
 * The block root inside the legacy sticky container (`offsetTop` 100,
 * `offsetBottom` 20). The sticky node is also the block root, so Puck's
 * selection ref and authored style variables land on the element that sticks.
 */
export const StickyRoot = ({
  children,
  id,
  className,
  style,
  rootRef,
  editing = false,
}: StickyRootProps) => {
  const setStickyNode = useStickyBox({ offsetTop: 100, offsetBottom: 20 });
  const setNode = useCallback(
    (node: HTMLDivElement | null) => {
      setStickyNode(editing ? null : node);
      rootRef?.(node);
    },
    [editing, setStickyNode, rootRef],
  );

  return (
    <div
      id={id}
      ref={setNode}
      className={cn(className, "puck-sidebar-sticky")}
      style={style}
    >
      {children}
    </div>
  );
};
