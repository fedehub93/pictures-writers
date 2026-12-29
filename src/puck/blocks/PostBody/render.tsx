import type { ReactNode } from "react";

import { TipTapContentRenderer } from "@/shared/components/tiptap-renderer/render";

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
import { cn } from "@/shared/lib/utils";

import type { PostBodyRenderProps } from "./types";

/**
 * Pure render shared by the editor canvas and the public server block.
 *
 * It carries the authored styles, animation and CSS ID and delegates the rich
 * text itself to the same TipTap renderer the hard-coded views use. An absent
 * body renders nothing publicly; the canvas keeps a selectable marker so the
 * author can still position and style the block.
 */
export const renderPostBodyBlock = ({
  body,
  renderBody,
  editing,
  puck,
  styles,
  animation,
}: PostBodyRenderProps): ReactNode => {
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

  if (!body && !editing) return null;

  return (
    <div
      id={getLayoutCssId(layout)}
      ref={puck?.dragRef}
      className={cn(
        "block puck-dim puck-typo puck-block-root",
        Object.keys(decorationVars).length > 0 ? "puck-deco" : undefined,
        getLayoutClassNames(layout, { editing }),
        getAnimationClassName(animation),
      )}
      style={styleVars}
    >
      {body ? (
        renderBody ? (
          renderBody(body)
        ) : (
          <TipTapContentRenderer content={body} />
        )
      ) : (
        <p className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
          Post body
        </p>
      )}
    </div>
  );
};
