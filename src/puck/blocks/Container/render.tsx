import type { PuckComponent } from "@puckeditor/core";

import {
  getDecorationVars,
  getSizeVars,
  getSpacingVars,
  getTypographyVars,
} from "@/puck/utils/get-style-vars";
import {
  getLayoutVars,
  hasAuthoredLayout,
} from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { getLayoutHtmlTag } from "@/puck/lib/html-tag";
import { getAnimationClassName } from "@/puck/utils/animation";
import { SlotSurface } from "@/puck/components/slot-surface";
import { resolveStyleGroups } from "@/puck/utils/style-tree";
import {
  resolveDecorationStateStyle,
  resolveTypographyStateStyle,
} from "@/puck/utils/style-state";

import { CONTAINER_DEFAULT_LAYOUT } from "./defaults";
import type { ContainerBlockProps } from "./types";

/**
 * Pure render shared by the editor canvas and the public page.
 *
 * It deliberately imports only the shared slot surface and the style-variable
 * utilities so the public render path never pulls in editor field modules.
 */
export const renderContainerBlock: PuckComponent<ContainerBlockProps> = ({
  items: Items,
  link,
  puck,
  styles,
  animation,
}) => {
  const { layout, size, spacing, typography, decoration } =
    resolveStyleGroups(styles);
  // A Layout value that carries only the CSS ID authors no layout; keep the
  // block box instead of replacing the default with an empty one.
  const effectiveLayout = hasAuthoredLayout(layout)
    ? layout
    : CONTAINER_DEFAULT_LAYOUT;

  const styleVars = {
    ...getLayoutVars(effectiveLayout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...getDecorationVars(decoration),
    ...resolveDecorationStateStyle(styles).vars,
    ...resolveTypographyStateStyle(styles).vars,
  };

  return (
    <SlotSurface
      Items={Items}
      styleVars={styleVars}
      layoutClassName={getLayoutClassNames(effectiveLayout, {
        editing: puck?.isEditing,
      })}
      animationClassName={getAnimationClassName(animation)}
      cssId={getLayoutCssId(layout)}
      rootTag={getLayoutHtmlTag(layout)}
      link={link}
      editing={puck?.isEditing}
      dragRef={puck?.dragRef}
    />
  );
};
