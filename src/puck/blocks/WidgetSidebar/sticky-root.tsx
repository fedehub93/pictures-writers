"use client";

import { useCallback, type CSSProperties, type ReactNode } from "react";
import { useStickyBox } from "react-sticky-box";

type StickyRootProps = {
  children: ReactNode;
  id?: string;
  className?: string;
  style?: CSSProperties;
  rootRef?: ((element: Element | null) => void) | null;
  /** The editor canvas previews in normal flow; the effect is published-only. */
  active?: boolean;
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
  active = true,
}: StickyRootProps) => {
  const setStickyNode = useStickyBox({ offsetTop: 100, offsetBottom: 20 });
  const setNode = useCallback(
    (node: HTMLDivElement | null) => {
      setStickyNode(active ? node : null);
      rootRef?.(node);
    },
    [active, setStickyNode, rootRef],
  );

  return (
    <div id={id} ref={setNode} className={className} style={style}>
      {children}
    </div>
  );
};
