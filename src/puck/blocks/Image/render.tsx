import type { PuckComponent } from "@puckeditor/core";

import {
  getDecorationVars,
  getSizeVars,
  getSpacingVars,
} from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { getAnimationClassName } from "@/puck/utils/animation";
import { resolveStyleGroups } from "@/puck/utils/style-tree";

import type { ImageBlockProps } from "./types";
import { getImageSizes } from "./image-sizes";
import { ImageBlockUi } from "./ui/image";

/**
 * Pure render shared by the editor canvas and the public page.
 *
 * It deliberately imports only the block UI and the shared style-variable
 * utilities so the public render path never pulls in editor field modules.
 *
 * Size, spacing and decoration are computed separately: Size describes the
 * block box, spacing the space around and inside it, and decoration styles the
 * picture that fills it.
 */
export const renderImageBlock: PuckComponent<ImageBlockProps> = ({
  image,
  puck,
  styles,
  animation,
}) => {
  const { layout, size, spacing, decoration } =
    resolveStyleGroups(styles);

  return (
    <ImageBlockUi
      image={image}
      layoutVars={getLayoutVars(layout)}
      sizeVars={getSizeVars(size)}
      spacingVars={getSpacingVars(spacing)}
      decorationVars={getDecorationVars(decoration)}
      layoutClassName={getLayoutClassNames(layout, {
        editing: puck?.isEditing,
      })}
      animationClassName={getAnimationClassName(animation)}
      cssId={getLayoutCssId(layout)}
      sizes={getImageSizes(size)}
      editing={puck?.isEditing}
      dragRef={puck?.dragRef}
    />
  );
};
