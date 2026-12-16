import type { Field } from "@puckeditor/core";

import {
  createStyleBaseField,
  type StyleBaseGroup,
} from "@/puck/utils/style-base-field";

export type BlockStyleFields = {
  layout: Field;
  size: Field;
  spacing: Field;
  typography?: Field;
  decoration?: Field;
};

/**
 * Build the single `styles` panel field for a block or document root.
 *
 * Every group keeps its own accordion and existing controls; the adapter
 * stores their values under `styles.base` in the canonical order Layout, Size,
 * Spacing, Typography and Decoration.
 */
export function createStylesField({
  layout,
  size,
  spacing,
  typography,
  decoration,
}: BlockStyleFields): Field {
  const groups: StyleBaseGroup[] = [
    { key: "layout", field: layout },
    { key: "size", field: size },
    { key: "spacing", field: spacing },
  ];

  if (typography) {
    groups.push({ key: "typography", field: typography });
  }

  if (decoration) {
    groups.push({ key: "decoration", field: decoration });
  }

  return createStyleBaseField(groups);
}
