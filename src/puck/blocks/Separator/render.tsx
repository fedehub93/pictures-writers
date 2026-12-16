import type { PuckComponent } from "@puckeditor/core";

import { getSizeVars, getSpacingVars } from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { resolveStyleGroups } from "@/puck/utils/style-tree";

import { SEPARATOR_DEFAULT_SIZE } from "./defaults";
import type { SeparatorBlockProps } from "./types";
import { SeparatorBlockUi } from "./ui/separator";

/**
 * Pure render shared by the editor canvas and the public page.
 *
 * It deliberately imports only the block UI and the shared style-variable
 * utilities so the public render path never pulls in editor field modules.
 */
export const renderSeparatorBlock: PuckComponent<SeparatorBlockProps> = ({
  puck,
  styles,
}) => {
  const { layout, size, spacing } = resolveStyleGroups(styles);
  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size ?? SEPARATOR_DEFAULT_SIZE),
    ...getSpacingVars(spacing),
  };

  return (
    <SeparatorBlockUi
      styleVars={styleVars}
      layoutClassName={getLayoutClassNames(layout, {
        editing: puck?.isEditing,
      })}
      cssId={getLayoutCssId(layout)}
      dragRef={puck?.dragRef}
    />
  );
};
