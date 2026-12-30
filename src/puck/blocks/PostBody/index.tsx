import type { ComponentConfig, PuckComponent } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";
import { readTemplateBody } from "@/puck/template/metadata";

import { renderPostBodyBlock } from "./render";
import type { PostBodyBlockProps } from "./types";

export type { PostBodyBlockProps };

/**
 * Canvas renderer for the Content block (registry key `PostBody`).
 *
 * It reads the viewed entity's body from the template metadata snapshot, the
 * same way the collection blocks read their previews. The public entry in
 * `render-config.tsx` goes through the server renderer and reads the same bag.
 */
const PostBodyEditorRender: PuckComponent<PostBodyBlockProps> = ({
  puck,
  ...props
}) => (
  <>
    {renderPostBodyBlock({
      ...props,
      body: readTemplateBody(puck.metadata),
      editing: puck.isEditing,
      puck,
    })}
  </>
);

export const PostBody: ComponentConfig<PostBodyBlockProps> = {
  label: "Content",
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
  render: PostBodyEditorRender,
};
