import type { Responsive } from "@/puck/utils/responsive";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { LayoutValue } from "@/puck/fields/layout";
import type { TypographyProps } from "@/puck/fields/typography";
import type { IconProps } from "@/puck/fields/icon";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type IconBlockProps = {
  icon?: IconProps;
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  styles?: PuckStyles;
};
