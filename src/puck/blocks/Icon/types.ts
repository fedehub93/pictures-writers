import type { IconProps } from "@/puck/fields/icon";
import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type IconBlockProps = {
  icon?: IconProps;
  styles?: PuckStyles;
  animation?: AnimationValue;
};
