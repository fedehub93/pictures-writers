import "server-only";

import { getSettings } from "@/data/settings";

import type { BrandBlockProps } from "./types";
import { renderBrandBlock } from "./render";

/**
 * Server renderer for the Brand block.
 *
 * The site name and logo live in Installation settings, which are only
 * readable on the server. The editor config in `./index.tsx` stays
 * database-free so it can be imported by the client-side region editor; both
 * sides share the same render function in `./render.tsx`.
 */
export const BrandServer = async ({
  content,
  layout,
  size,
  spacing,
  typography,
  styles,
}: BrandBlockProps) => {
  const settings = await getSettings();

  return renderBrandBlock({
    content,
    layout,
    size,
    spacing,
    typography,
    styles,
    siteName: settings.siteName ?? undefined,
    logoUrl: settings.logoUrl ?? undefined,
  });
};
