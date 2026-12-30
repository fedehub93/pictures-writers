import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";
import type { IconProps } from "@/puck/fields/icon";
import type { BlockDragRef } from "@/puck/types";
import type {
  ButtonIconPosition,
  ButtonVariant,
} from "@/puck/blocks/Button/types";
import type {
  ProductActionBehavior,
  ProductActionContext,
} from "@/modules/shop/products/lib/product-actions";

/**
 * The Action button's authored content: the Button's visual fields (variant,
 * label, icon) without a link target, plus the catalog action picked for the
 * product. The stored action is a catalog key, never a URL or handler.
 */
export type ActionButtonContentProps = {
  variant?: ButtonVariant;
  label?: string;
  icon?: IconProps;
  iconPosition?: ButtonIconPosition;
  iconSpacing?: string;
};

export type ActionButtonProps = {
  action?: string;
  button?: ActionButtonContentProps;
  styles?: PuckStyles;
  animation?: AnimationValue;
};

export type ActionButtonViewProps = {
  behavior: ProductActionBehavior;
  actionKey: string;
  product: ProductActionContext;
  button?: ActionButtonContentProps;
  label: string;
  styleVars: Record<string, string>;
  layoutClassName?: string;
  animationClassName?: string;
  cssId?: string;
  editing?: boolean;
  dragRef?: BlockDragRef;
};
