/**
 * Stroke width bounds shared by the Icon panel control and the renderers.
 * Values are Lucide's unitless `strokeWidth` scale; the default matches
 * Lucide's own default (2), while the Navbar passes its own 1 for existing
 * icons.
 */
export const ICON_STROKE_WIDTH = {
  min: 0.5,
  max: 4,
  step: 0.25,
  default: 2,
} as const;

export function clampIconStrokeWidth(
  value: unknown,
  fallback: number = ICON_STROKE_WIDTH.default,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;

  return Math.min(
    ICON_STROKE_WIDTH.max,
    Math.max(ICON_STROKE_WIDTH.min, value),
  );
}

export function formatIconStrokeWidth(value: number): string {
  return Number(value.toFixed(2)).toString();
}
