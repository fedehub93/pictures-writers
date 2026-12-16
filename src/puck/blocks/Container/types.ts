import type { Slot } from "@puckeditor/core";

import type { Responsive } from "@/puck/utils/responsive";
import type { LayoutValue } from "@/puck/fields/layout";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { TypographyProps } from "@/puck/fields/typography";
import type { DecorationProps } from "@/puck/fields/decoration";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type ContainerBlockProps = {
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  decoration?: Responsive<DecorationProps>;
  styles?: PuckStyles;
  items: Slot;
};
