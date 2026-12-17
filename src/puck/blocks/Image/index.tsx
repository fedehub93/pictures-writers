import { type ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { ImageField } from "@/puck/fields/image";
import { decorationBaseGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";

import type { ImageBlockProps } from "./types";
import { renderImageBlock } from "./render";

export type { ImageBlockProps };

/**
 * No `defaultProps`: a freshly dropped image keeps its natural size (ADR-0039,
 * revision). Filling the box stays one authored Size value away, and a
 * default width would also reach every stored document that never declared one
 * once the default is applied on the public render.
 */
export const ImageBlock: ComponentConfig<ImageBlockProps> = {
  // The box that carries the authored size (the `<a>` or the `<div>`) is
  // the block root; the render attaches `puck.dragRef` to it and `inline` is
  // Puck's only supported way to skip its wrapper `div`.
  inline: true,
  fields: {
    image: ImageField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      // Image paints Decoration on its <img> surface, not on the block root,
      // so Hover stays out of its Decoration group until that surface is root.
      decoration: decorationBaseGroupField,
    }),
    animation: AnimationField,
  },
  render: renderImageBlock,
};
