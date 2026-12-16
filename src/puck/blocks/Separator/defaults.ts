import type { SizeProps } from "@/puck/fields/size";
import type { Responsive } from "@/puck/utils/responsive";

/**
 * Default box of a new Separator: a full-width two-pixel rule.
 *
 * The size travels through the size variables because `.puck-dim` resets the
 * box scope. The render and the editor defaults share this constant so a block
 * missing the field still shows the same rule.
 */
export const SEPARATOR_DEFAULT_SIZE: Responsive<SizeProps> = {
  desktop: {
    width: "100%",
    height: "2px",
  },
};
