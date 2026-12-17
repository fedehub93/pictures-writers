import type { ImageProps } from "@/puck/fields/image";
import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type ImageBlockProps = {
  image?: ImageProps;
  styles?: PuckStyles;
  animation?: AnimationValue;
};
