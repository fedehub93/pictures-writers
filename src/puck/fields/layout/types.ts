import type { Responsive } from "@/puck/utils/responsive";

import type { LayoutProps } from "./index";

/**
 * A block's Layout value.
 *
 * The responsive entries keep the visual layout desktop-first; `cssId` is the
 * block's identity and deliberately sits beside them, not inside a breakpoint.
 * It is optional, so every document saved before the field existed keeps
 * rendering unchanged.
 */
export type LayoutValue = Responsive<LayoutProps> & {
  /**
   * Normalized internal anchor. Absent means the block emits no `id`.
   * Stored values are re-normalized by the render (see `getLayoutCssId`).
   */
  cssId?: string;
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
