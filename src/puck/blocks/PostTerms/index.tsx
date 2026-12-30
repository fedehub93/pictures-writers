import type { ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";

import { POST_TERMS_DEFAULT_PROPS } from "./defaults";
import {
  PostTermsLabelField,
  PostTermsShowIconField,
  PostTermsTaxonomyField,
} from "./field";
import { renderPostTermsBlock } from "./render";
import type { PostTermsBlockProps } from "./types";

export type { PostTermsBlockProps, PostTermsTaxonomy } from "./types";

/**
 * Post terms block for post detail templates: renders the viewed post's own
 * tags or categories as the legacy linked Badge list, reading the post
 * context from Puck metadata on both the canvas and the public page. Offered
 * only in the POST_DETAIL template palette (see the template editor config).
 */
export const PostTerms: ComponentConfig<PostTermsBlockProps> = {
  inline: true,
  fields: {
    taxonomy: PostTermsTaxonomyField,
    label: PostTermsLabelField,
    showIcon: PostTermsShowIconField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: POST_TERMS_DEFAULT_PROPS,
  render: renderPostTermsBlock,
};
