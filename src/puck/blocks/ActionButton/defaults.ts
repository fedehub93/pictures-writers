import { DEFAULT_PRODUCT_ACTION_KEY } from "@/modules/shop/products/lib/product-actions";
import { BUTTON_DEFAULT_VARIANT } from "@/puck/blocks/Button/constants";

import type { ActionButtonProps } from "./types";

/**
 * The Action button starts on the checkout action with the Button's default
 * variant. The label stays unauthored so the selected catalog entry's default
 * label shows until the author overrides it; a cleared label returns to it.
 */
export const ACTION_BUTTON_DEFAULT_PROPS: ActionButtonProps = {
  action: DEFAULT_PRODUCT_ACTION_KEY,
  button: {
    variant: BUTTON_DEFAULT_VARIANT,
  },
};
