import type { HtmlTagChoice } from "@/puck/lib/html-tag";
import type { Responsive } from "@/puck/utils/responsive";

import type { LayoutProps } from "./index";

/**
 * A block's Layout value.
 *
 * The responsive entries keep the visual layout desktop-first; `cssId` and
 * `htmlTag` are the block's identity and root semantics, so they deliberately
 * sit beside them, not inside a breakpoint. Both are optional, so every
 * document saved before the fields existed keeps rendering unchanged.
 */
export type LayoutValue = Responsive<LayoutProps> & {
  /**
   * Normalized CSS ID. Absent means the block emits no `id`.
   * Stored values are re-normalized by the render (see `getLayoutCssId`).
   */
  cssId?: string;
  /**
   * Explicit root HTML tag for the Container. Sparse: absent, `"default"` and
   * unknown values all resolve to the native `div` (see `getLayoutHtmlTag`).
   */
  htmlTag?: HtmlTagChoice;
};

export type DisplayType = "block" | "flex" | "grid" | "none";
export type FlexDirection = "row" | "column" | "row-reverse" | "column-reverse";
export type JustifyContent =
  | "start"
  | "center"
  | "end"
  | "space-between"
  | "space-around"
  | "space-evenly";
export type AlignItems = "start" | "center" | "end" | "stretch";

export interface LayoutSubComponentProps {
  values: Partial<LayoutProps>;
  update: (updates: Partial<LayoutProps>) => void;
  resetProp: (key: keyof LayoutProps) => void;
}
