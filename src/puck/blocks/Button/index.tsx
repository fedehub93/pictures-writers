import { type ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { createSizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";

import { BUTTON_DEFAULT_PROPS } from "../defaults";
import { ButtonContentField } from "./field";

import type { ButtonProps } from "./types";
import { renderButtonBlock } from "./render";
import { BUTTON_BASE_WIDTH } from "./constants";

export type { ButtonProps };

export const ButtonBlock: ComponentConfig<ButtonProps> = {
  // The rendered anchor is the block root; the render hands `puck.dragRef` to
  // it and `inline` is Puck's only supported way to skip its wrapper `div`.
  inline: true,
  fields: {
    button: ButtonContentField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: createSizeGroupField({ baseWidth: BUTTON_BASE_WIDTH }),
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: BUTTON_DEFAULT_PROPS,
  render: renderButtonBlock,
};
