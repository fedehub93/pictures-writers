import { type ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { containerLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";
import { getLayoutHtmlTag } from "@/puck/lib/html-tag";

import { CONTAINER_DEFAULT_PROPS } from "../defaults";

import { ContainerLinkField } from "./field";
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
  link: ContainerLinkField,
  animation: AnimationField,
};

const CONTAINER_FIELDS_WITHOUT_LINK = (() => {
  const { link: _link, ...fields } = CONTAINER_FIELDS;
  return fields;
})();

export const ContainerBlock: ComponentConfig<ContainerBlockProps> = {
  // Puck's `inline` branch is the only supported way to skip the per-block
  // wrapper `div`; the render attaches `puck.dragRef` to the slot root. See
  // `SlotSurface` for the contract.
  inline: true,
  fields: CONTAINER_FIELDS,
  // The whole-block link only exists on an anchor root, so the Link field is
  // hidden while the HTML tag is the default/another tag.
  resolveFields: ({ props }) =>
    getLayoutHtmlTag(props.styles?.base?.layout) === "a"
      ? CONTAINER_FIELDS
      : CONTAINER_FIELDS_WITHOUT_LINK,
  defaultProps: CONTAINER_DEFAULT_PROPS,
  render: renderContainerBlock,
};
