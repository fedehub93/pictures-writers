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

/**
 * Resolve the Separator's size with the block's per-property defaults.
 *
 * Clearing one Size value — including resetting the quick Weight control —
 * removes only that property at the current Breakpoint. The missing property
 * must still resolve to the block default (full width, 2px rule), as it did
 * before any size was authored.
 */
export function resolveSeparatorSize(
  size: Responsive<SizeProps> | undefined,
): Responsive<SizeProps> {
  const desktop: SizeProps = { ...SEPARATOR_DEFAULT_SIZE.desktop };

  for (const [key, value] of Object.entries(size?.desktop ?? {})) {
    if (typeof value === "string" && value.trim() !== "") {
      desktop[key as keyof SizeProps] = value;
    }
  }

  return { ...size, desktop };
}
