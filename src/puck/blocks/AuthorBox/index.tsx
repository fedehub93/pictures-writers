import type { ComponentConfig } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";

import { AUTHOR_BOX_DEFAULT_PROPS } from "./defaults";
import {
  AuthorBoxLabelField,
  AuthorBoxLayoutField,
  AuthorBoxShowAvatarField,
  AuthorBoxShowBioField,
} from "./field";
import { renderAuthorBoxBlock } from "./render";
import type { AuthorBoxBlockProps } from "./types";

export type { AuthorBoxBlockProps, AuthorBoxLayout } from "./types";

/**
 * Author box block for post detail templates: renders every author of the
 * viewed post in editorial author order with the legacy heading, circular
 * avatar frame, name and biography, reading the post context from Puck
 * metadata on both the canvas and the public page. Offered only in the
 * POST_DETAIL template palette (see the template editor config).
 */
export const AuthorBox: ComponentConfig<AuthorBoxBlockProps> = {
  inline: true,
  fields: {
    label: AuthorBoxLabelField,
    showAvatar: AuthorBoxShowAvatarField,
    showBio: AuthorBoxShowBioField,
    avatarLayout: AuthorBoxLayoutField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: AUTHOR_BOX_DEFAULT_PROPS,
  render: renderAuthorBoxBlock,
};
