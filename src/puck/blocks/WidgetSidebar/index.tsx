import type { ComponentConfig, PuckComponent } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";
import { readCollectionPreview } from "@/puck/collection-preview";

import { SIDEBAR_WIDGETS_COLLECTION } from "./defaults";
import { renderWidgetSidebarBlock } from "./render";
import {
  isSidebarWidgetSnapshot,
  type SidebarWidgetSnapshot,
  type WidgetSidebarBlockProps,
} from "./types";

export type { SidebarWidgetSnapshot, WidgetSidebarBlockProps } from "./types";

/**
 * Canvas renderer for the Widget sidebar block.
 *
 * The builder opens with a server snapshot of the enabled `POST_SIDEBAR`
 * widgets already resolved against the sample post's categories, carried
 * through Puck metadata. The editor path stays database-free and never
 * fetches from the browser; the public renderer in `./server.tsx` queries the
 * widgets on the server. Both paths call the same pure render.
 */
const WidgetSidebarEditorRender: PuckComponent<WidgetSidebarBlockProps> = ({
  puck,
  ...props
}) => {
  const preview = readCollectionPreview<SidebarWidgetSnapshot>(
    puck.metadata,
    SIDEBAR_WIDGETS_COLLECTION,
  );

  return (
    <>
      {renderWidgetSidebarBlock({
        ...props,
        widgets: preview.items.filter(isSidebarWidgetSnapshot),
        editing: puck.isEditing,
        puck,
      })}
    </>
  );
};

export const WidgetSidebar: ComponentConfig<WidgetSidebarBlockProps> = {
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
  render: WidgetSidebarEditorRender,
};
