import type { PuckComponent } from "@puckeditor/core";

import {
  getDecorationVars,
  getSizeVars,
  getSpacingVars,
  getTypographyVars,
} from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { resolveStyleGroups } from "@/puck/utils/style-tree";

import type { HeadingProps } from "./types";
import { HeadingBlockUi } from "./ui/heading";

/**
 * Pure render shared by the editor canvas and the public page.
 *
 * It deliberately imports only the block UI and the shared style-variable
 * utilities so the public render path never pulls in editor field modules.
 */
export const renderHeadingBlock: PuckComponent<HeadingProps> = ({
  text,
  level,
  puck,
  ...styleProps
}) => {
  const { layout, size, spacing, typography, decoration } =
    resolveStyleGroups(styleProps);
  const decorationVars = getDecorationVars(decoration);
  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...decorationVars,
  };

  return (
    <HeadingBlockUi
      text={text}
      level={level}
      styleVars={styleVars}
      decorationClassName={
        Object.keys(decorationVars).length > 0 ? "puck-deco" : undefined
      }
      layoutClassName={getLayoutClassNames(layout, {
        editing: puck?.isEditing,
      })}
      cssId={getLayoutCssId(layout)}
      dragRef={puck?.dragRef}
    />
  );
};
