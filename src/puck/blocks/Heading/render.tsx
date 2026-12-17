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
import { getAnimationClassName } from "@/puck/utils/animation";
import { resolveStyleGroups } from "@/puck/utils/style-tree";
import {
  resolveDecorationStateStyle,
  resolveTypographyStateStyle,
} from "@/puck/utils/style-state";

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
  styles,
  animation,
}) => {
  const { layout, size, spacing, typography, decoration } =
    resolveStyleGroups(styles);
  const decorationVars = {
    ...getDecorationVars(decoration),
    ...resolveDecorationStateStyle(styles).vars,
  };
  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...resolveTypographyStateStyle(styles).vars,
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
      animationClassName={getAnimationClassName(animation)}
      cssId={getLayoutCssId(layout)}
      dragRef={puck?.dragRef}
    />
  );
};
