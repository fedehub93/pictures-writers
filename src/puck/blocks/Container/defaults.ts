import type { LayoutValue } from "@/puck/fields/layout";

/**
 * The Container starts as a block box.
 *
 * `.puck-layout` reads the display from `--disp-d`, so a container with no
 * authored layout needs this default on both render paths. The render also
 * falls back to it when a Layout value carries only the CSS ID, because that
 * value authors no layout.
 */
export const CONTAINER_DEFAULT_LAYOUT: LayoutValue = {
  desktop: { display: "block" },
};
