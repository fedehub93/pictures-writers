import { RootConfig } from "@puckeditor/core";

import { decorationBaseGroupField } from "@/puck/fields/decoration";
import { rootLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";

import type { RootProps } from "./types";
import { renderRoot } from "./render";

export type { RootProps };

export const RootEditor: RootConfig<RootProps> = {
  fields: {
    styles: createStylesField({
      layout: rootLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      decoration: decorationBaseGroupField,
    }),
  },
  render: renderRoot,
};
