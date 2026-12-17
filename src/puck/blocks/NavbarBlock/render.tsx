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
import { resolveDecorationStateStyle } from "@/puck/utils/style-state";

import { getNavbarAppearanceVars } from "./lib/appearance";
import type { NavbarBlockRenderProps } from "./types";
import { NavbarBlockUi } from "./ui/navbar-block";

/**
 * Pure render shared by the editor canvas and the public server renderer.
 *
 * The editor path receives the stored typed menu tree; the server renderer
 * resolves its SmartLinks and calls this function with the resolved tree. It
 * imports only the block UI and the shared style-variable utilities, so the
 * editor canvas stays database-free and the public path never pulls in editor
 * field modules.
 *
 * Size, spacing, decoration and navigation appearance are opt-in: with no value
 * no CSS variables are emitted, so the navigation keeps its own spacing and
 * surface.
 */
export const renderNavbarBlock = ({
  content,
  appearance,
  editing,
  dragRef,
  styles,
  animation,
}: NavbarBlockRenderProps) => {
  const { layout, size, spacing, decoration } =
    resolveStyleGroups(styles);
  const appearanceVars = getNavbarAppearanceVars(appearance);
  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getDecorationVars(decoration),
    ...resolveDecorationStateStyle(styles).vars,
    ...appearanceVars,
  };

  return (
    <NavbarBlockUi
      items={content?.items}
      layout={content?.layout}
      collapseAt={content?.collapseAt}
      styleVars={styleVars}
      appearanceVars={appearanceVars}
      layoutClassName={getLayoutClassNames(layout, { editing })}
      animationClassName={getAnimationClassName(animation)}
      cssId={getLayoutCssId(layout)}
      editing={editing}
      dragRef={dragRef}
    />
  );
};
