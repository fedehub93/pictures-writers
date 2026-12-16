import type { Responsive } from "@/puck/utils/responsive";
import type { ImageProps } from "@/puck/fields/image";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { DecorationProps } from "@/puck/fields/decoration";
import type { LayoutValue } from "@/puck/fields/layout";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type ImageBlockProps = {
  image?: ImageProps;
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  decoration?: Responsive<DecorationProps>;
  styles?: PuckStyles;
};
