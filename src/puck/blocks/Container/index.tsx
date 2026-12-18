import { type ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";

import { CONTAINER_DEFAULT_PROPS } from "../defaults";

import { containerLayoutGroupField } from "./layout-field";
import type { ContainerBlockProps } from "./types";
import { renderContainerBlock } from "./render";

export type { ContainerBlockProps };

const CONTAINER_FIELDS = {
  styles: createStylesField({
    layout: containerLayoutGroupField,
    size: sizeGroupField,
    spacing: spacingGroupField,
    typography: typographyGroupField,
    decoration: decorationGroupField,
  }),
  items: {
    type: "slot" as const,
  },
  animation: AnimationField,
};

export const ContainerBlock: ComponentConfig<ContainerBlockProps> = {
  // Puck's `inline` branch is the only supported way to skip the per-block
  // wrapper `div`; the render attaches `puck.dragRef` to the slot root. See
  // `SlotSurface` for the contract.
  inline: true,
  fields: CONTAINER_FIELDS,
  defaultProps: CONTAINER_DEFAULT_PROPS,
  render: renderContainerBlock,
};
