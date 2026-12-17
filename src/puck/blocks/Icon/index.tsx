import { type ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";
import { IconField } from "@/puck/fields/icon";

import type { IconBlockProps } from "./types";
import { renderIconBlock } from "./render";

export type { IconBlockProps };

export const IconBlock: ComponentConfig<IconBlockProps> = {
  // The rendered `<svg>` is the block root; the render attaches
  // `puck.dragRef` to it and `inline` is Puck's only supported way to skip its
  // wrapper `div`.
  inline: true,
  fields: {
    icon: IconField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
    }),
    animation: AnimationField,
  },
  render: renderIconBlock,
};
