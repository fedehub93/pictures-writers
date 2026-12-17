import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";
import type { HydratedFormProps } from "@/puck/fields/form";

export type FormBlockProps = {
  form?: HydratedFormProps;
  styles?: PuckStyles;
  animation?: AnimationValue;
};
