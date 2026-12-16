import { decorationGroupField } from "@/puck/fields/decoration";
import { typographyGroupField } from "@/puck/fields/typography";
import { createStyleBaseField } from "@/puck/utils/style-base-field";

/**
 * Shared styles field for blocks that expose both Typography and Decoration.
 *
 * The single `styles` prop carries the canonical state-first style tree; each
 * group keeps its own accordion and existing controls.
 */
export const TypographyDecorationField = createStyleBaseField([
  { key: "typography", field: typographyGroupField },
  { key: "decoration", field: decorationGroupField },
]);
