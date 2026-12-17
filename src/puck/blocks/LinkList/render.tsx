import {
  getSizeVars,
  getSpacingVars,
  getTypographyVars,
} from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { getAnimationClassName } from "@/puck/utils/animation";
import { resolveStyleGroups } from "@/puck/utils/style-tree";
import { resolveTypographyStateStyle } from "@/puck/utils/style-state";

import type { LinkListBlockRenderProps } from "./types";
import { LinkListBlockUi } from "./ui/link-list";

/**
 * Pure render shared by the editor canvas and the public Site region.
 *
 * It deliberately imports only the block UI and the shared style-variable
 * utilities so the public render path never pulls in editor field modules.
 *
 * `editing` is passed by the editor-only entry in `./index.tsx`; the public
 * render config omits it, so the published footer ships no click behaviour.
 */
export const renderLinkListBlock = ({
  content,
  editing,
  dragRef,
  styles,
  animation,
}: LinkListBlockRenderProps) => {
  const { layout, size, spacing, typography } =
    resolveStyleGroups(styles);
  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...resolveTypographyStateStyle(styles).vars,
  };

  return (
    <LinkListBlockUi
      title={content?.title}
      links={content?.links}
      styleVars={styleVars}
      layoutClassName={getLayoutClassNames(layout, { editing })}
      animationClassName={getAnimationClassName(animation)}
      cssId={getLayoutCssId(layout)}
      editing={editing}
      dragRef={dragRef}
    />
  );
};
