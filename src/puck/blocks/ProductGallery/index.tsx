import type { ComponentConfig, PuckComponent } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";
import { readTemplateGallery } from "@/puck/template/metadata";

import { renderProductGalleryBlock } from "./render";
import type { ProductGalleryBlockProps } from "./types";

export type { ProductGalleryBlockProps };

/**
 * Canvas renderer for the Product gallery block.
 *
 * It reads the viewed product's gallery from the template metadata snapshot,
 * the same way the Content block reads the entity's body. The public entry
 * in `render-config.tsx` goes through the server renderer and reads the same
 * bag.
 */
const ProductGalleryEditorRender: PuckComponent<ProductGalleryBlockProps> = ({
  puck,
  ...props
}) => (
  <>
    {renderProductGalleryBlock({
      ...props,
      gallery: readTemplateGallery(puck.metadata),
      editing: puck.isEditing,
      puck,
    })}
  </>
);

export const ProductGallery: ComponentConfig<ProductGalleryBlockProps> = {
  label: "Product gallery",
  // The rendered div is the block root and receives `puck.dragRef`; `inline`
  // is Puck's only supported way to skip its wrapper.
  inline: true,
  fields: {
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  render: ProductGalleryEditorRender,
};
