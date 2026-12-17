import type { PuckComponent } from "@puckeditor/core";

import { getSizeVars, getSpacingVars } from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { getAnimationClassName } from "@/puck/utils/animation";
import { resolveStyleGroups } from "@/puck/utils/style-tree";

import type { FormBlockProps } from "./types";
import { FormBlockUi } from "./ui/form";

/**
 * Pure render shared by the editor canvas and the public page.
 *
 * It deliberately imports only the block UI and the shared style-variable
 * utilities so the public render path never pulls in editor field modules.
 */
export const renderFormBlock: PuckComponent<FormBlockProps> = ({
  form,
  puck,
  styles,
  animation,
}) => {
  const { layout, size, spacing } = resolveStyleGroups(styles);
  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
  };

  return (
    <FormBlockUi
      form={form}
      styleVars={styleVars}
      layoutClassName={getLayoutClassNames(layout, {
        editing: puck?.isEditing,
      })}
      animationClassName={getAnimationClassName(animation)}
      cssId={getLayoutCssId(layout)}
      dragRef={puck?.dragRef}
    />
  );
};
