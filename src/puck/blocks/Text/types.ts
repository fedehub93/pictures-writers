import type { ReactNode } from "react";

import type { Responsive } from "@/puck/utils/responsive";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { LayoutValue } from "@/puck/fields/layout";
import type { TypographyProps } from "@/puck/fields/typography";
import type { DecorationProps } from "@/puck/fields/decoration";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type TextBlockProps = {
  /**
   * Authored rich text HTML.
   *
   * The field is a `richtext` descriptor shared with the public render config:
   * the canvas mounts Puck's editor in place of the value, and the
   * published page resolves the same stored HTML with the same schema.
   */
  text?: ReactNode;
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  decoration?: Responsive<DecorationProps>;
  styles?: PuckStyles;
};
