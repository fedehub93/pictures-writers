import type { Responsive } from "@/puck/utils/responsive";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { LayoutValue } from "@/puck/fields/layout";
import type { PuckStyles } from "@/puck/utils/style-tree";
import type { HydratedFormProps } from "@/puck/fields/form";

export type FormBlockProps = {
  form?: HydratedFormProps;
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  styles?: PuckStyles;
};
