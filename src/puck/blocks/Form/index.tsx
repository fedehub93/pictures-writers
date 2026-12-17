import { type ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { FormField } from "@/puck/fields/form";

import { FORM_DEFAULT_PROPS } from "../defaults";

import type { FormBlockProps } from "./types";
import { renderFormBlock } from "./render";

export type { FormBlockProps };

export const FormBlock: ComponentConfig<FormBlockProps> = {
  // The wrapper that carries the authored box is the block root; the
  // render attaches `puck.dragRef` to it and `inline` is Puck's only supported
  // way to skip its wrapper `div`.
  inline: true,
  fields: {
    form: FormField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: FORM_DEFAULT_PROPS,
  render: renderFormBlock,
};
