import { type ComponentConfig } from "@puckeditor/core";

import { richTextFields } from "@/puck/fields/rich-text";
import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";

import { HEADING_DEFAULT_PROPS } from "../defaults";

import type { HeadingProps } from "./types";
import { HeadingLevelField } from "./field";
import { renderHeadingBlock } from "./render";

export type { HeadingProps };

export const Heading: ComponentConfig<HeadingProps> = {
  // The block root is the element the render attaches `puck.dragRef` to;
  // `inline` is Puck's only supported way to skip its wrapper `div`.
  inline: true,
  fields: {
    text: richTextFields.heading,
    level: HeadingLevelField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: HEADING_DEFAULT_PROPS,
  render: renderHeadingBlock,
};
