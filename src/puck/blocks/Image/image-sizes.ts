import type { SizeProps } from "@/puck/fields/size";
import { BREAKPOINTS } from "@/puck/utils/breakpoints";
import type { Responsive } from "@/puck/utils/responsive";
import { getSizeVars } from "@/puck/utils/get-style-vars";

const FALLBACK_SIZE = "100vw";

/** A percentage width maps to the same numeric viewport unit. */
const PERCENTAGE = /^(\d+(?:\.\d+)?|\.\d+)%$/;

/** Fixed CSS lengths that a `sizes` hint can keep as authored. */
const FIXED_LENGTH =
  /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|em|rem|ex|ch|cap|ic|lh|rlh|vw|vh|vi|vb|vmin|vmax|cqw|cqh|cqi|cqb|cqmin|cqmax|cm|mm|q|in|pt|pc)$/i;

const BREAKPOINT_MIN_WIDTH: Record<"desktop" | "tablet", number> = {
  desktop: BREAKPOINTS.desktop.minWidth,
  tablet: BREAKPOINTS.tablet.minWidth,
};

/**
 * Convert an authored Width into one `sizes` source-size entry.
 *
 * A percentage maps to the same numeric viewport width and a fixed CSS length
 * is kept. Values a `sizes` hint cannot express (`auto`, `fit-content`, empty,
 * calc, keywords) fall back to the full viewport.
 */
const toSourceSize = (width?: string): string => {
  const value = width?.trim();

  if (!value) return FALLBACK_SIZE;

  const percentage = value.match(PERCENTAGE);

  if (percentage) return `${percentage[1]}vw`;

  if (FIXED_LENGTH.test(value)) return value;

  return FALLBACK_SIZE;
};

/**
 * Derive the `sizes` hint from the Image block's authored Width.
 *
 * The width comes from the style ladder's desktop → tablet → mobile cascade.
 * A media condition is emitted only when its value differs from the next
 * narrower breakpoint's, and the result is never stored in the document.
 */
export const getImageSizes = (size?: Responsive<SizeProps>): string => {
  const vars = getSizeVars(size);
  const desktop = toSourceSize(vars["--w-d"]);
  const tablet = toSourceSize(vars["--w-t"] ?? vars["--w-d"]);
  const mobile = toSourceSize(
    vars["--w-m"] ?? vars["--w-t"] ?? vars["--w-d"],
  );

  const parts: string[] = [];

  if (desktop !== tablet) {
    parts.push(
      `(min-width: ${BREAKPOINT_MIN_WIDTH.desktop}px) ${desktop}`,
    );
  }

  if (tablet !== mobile) {
    parts.push(
      `(min-width: ${BREAKPOINT_MIN_WIDTH.tablet}px) ${tablet}`,
    );
  }

  parts.push(mobile);

  return parts.join(", ");
};
