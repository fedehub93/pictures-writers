import type { ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { createSizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";

import { BUTTON_BASE_WIDTH } from "@/puck/blocks/Button/constants";

import { ActionField } from "./action-field";
import { ActionButtonContentField } from "./field";
import { ACTION_BUTTON_DEFAULT_PROPS } from "./defaults";
import { renderActionButtonBlock } from "./render";
import type { ActionButtonProps } from "./types";

export type {
  ActionButtonContentProps,
  ActionButtonProps,
} from "./types";

/**
 * One generic Action button for product detail templates: a catalog action
 * plus the Button's visual fields, with no link target. Offered only in the
 * PRODUCT_DETAIL template palette (see the template editor config).
 */
export const ActionButton: ComponentConfig<ActionButtonProps> = {
  inline: true,
  fields: {
    action: ActionField,
    button: ActionButtonContentField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: createSizeGroupField({ baseWidth: BUTTON_BASE_WIDTH }),
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: ACTION_BUTTON_DEFAULT_PROPS,
  render: renderActionButtonBlock,
};
