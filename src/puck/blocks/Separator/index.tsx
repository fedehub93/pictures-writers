import { type ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationBaseGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";

import { SEPARATOR_DEFAULT_PROPS } from "../defaults";

import type { SeparatorBlockProps } from "./types";
import { renderSeparatorBlock } from "./render";
import { separatorQuickControlsField } from "./quick-controls-field";

export type { SeparatorBlockProps };

export const SeparatorBlock: ComponentConfig<SeparatorBlockProps> = {
  // The box that carries the authored size and spacing is the block root; the render
  // attaches `puck.dragRef` to it and `inline` is Puck's only supported way to
  // skip its wrapper `div`.
  inline: true,
  fields: {
    styles: createStylesField({
      quick: separatorQuickControlsField,
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      // The Separator paints Decoration on its inner rule, not on the block
      // root, so its Decoration group stays base-only like Image's.
      decoration: decorationBaseGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: SEPARATOR_DEFAULT_PROPS,
  render: renderSeparatorBlock,
};
