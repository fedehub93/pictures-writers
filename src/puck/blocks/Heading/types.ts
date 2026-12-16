import type { ReactNode } from "react";

import type { Responsive } from "@/puck/utils/responsive";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { LayoutValue } from "@/puck/fields/layout";
import type { TypographyProps } from "@/puck/fields/typography";
import type { DecorationProps } from "@/puck/fields/decoration";
import type { PuckStyles } from "@/puck/utils/style-tree";

import type { HeadingLevel } from "./level";

export type HeadingProps = {
  text?: ReactNode;
  /**
   * The heading element the block emits.
   *
   * Semantics, not styling: it is not responsive, and the render validates it
   * against the closed `HEADING_LEVELS` list before producing a tag.
   */
  level?: HeadingLevel;
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  decoration?: Responsive<DecorationProps>;
  styles?: PuckStyles;
};
