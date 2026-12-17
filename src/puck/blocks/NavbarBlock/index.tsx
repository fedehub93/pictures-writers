import { ComponentConfig, type PuckComponent } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";

import { NAVBAR_BLOCK_DEFAULT_PROPS } from "../defaults";

import { NavbarContentField } from "./field";
import { NavbarStyleField } from "./style-field";
import type { NavbarBlockProps } from "./types";
import { renderNavbarBlock } from "./render";

export type { NavbarBlockProps };

const NavbarBlockEditorRender: PuckComponent<NavbarBlockProps> = ({
  puck,
  ...props
}) =>
  renderNavbarBlock({
    ...props,
    editing: puck.isEditing,
    // The block declares `inline`, so Puck hands it the selection ref instead
    // of wrapping it; the UI attaches it to the block root.
    dragRef: puck.dragRef,
  });

export const NavbarBlock: ComponentConfig<NavbarBlockProps> = {
  // The navigation root is the block root and receives `puck.dragRef`;
  // `inline` is Puck's only supported way to skip its wrapper `div`.
  inline: true,
  fields: {
    content: NavbarContentField,
    appearance: NavbarStyleField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: NAVBAR_BLOCK_DEFAULT_PROPS,
  render: NavbarBlockEditorRender,
};
