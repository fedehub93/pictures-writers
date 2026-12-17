import { ComponentConfig } from "@puckeditor/core";

import { richTextFields } from "@/puck/fields/rich-text";
import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";

import { TEXT_DEFAULT_PROPS } from "../defaults";

import type { TextBlockProps } from "./types";
import { renderTextBlock } from "./render";

export type { TextBlockProps };

export const Text: ComponentConfig<TextBlockProps> = {
  // The div is the block root; the render attaches `puck.dragRef` to it and
  // `inline` is Puck's only supported way to skip its wrapper `div`.
  inline: true,
  fields: {
    text: richTextFields.text,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: TEXT_DEFAULT_PROPS,
  render: renderTextBlock,
};
