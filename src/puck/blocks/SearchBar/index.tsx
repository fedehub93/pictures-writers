import { ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";

import { SEARCH_BAR_DEFAULT_PROPS } from "../defaults";

import { SearchBarContentField } from "./field";
import type { SearchBarBlockProps } from "./types";
import { renderSearchBarBlock } from "./render";

export type { SearchBarBlockProps };

/**
 * The public blog search as a Header block.
 *
 * Placeholder and variant live in the nested content object; the shared
 * Size, Spacing and Decoration fields style the wrapper around the control.
 */
export const SearchBar: ComponentConfig<SearchBarBlockProps> = {
  // The wrapper rendered by `renderSearchBarBlock` is the block root and
  // receives `puck.dragRef`; `inline` is Puck's only supported way to skip its
  // wrapper `div`.
  inline: true,
  fields: {
    content: SearchBarContentField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: SEARCH_BAR_DEFAULT_PROPS,
  render: renderSearchBarBlock,
};
