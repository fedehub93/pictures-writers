import type { Breakpoint } from "@/puck/utils/breakpoints";
import { FONT_SIZE_PRESETS } from "./presets";

export type LineHeightSource = "override" | "paired";

export interface LineHeightResolution {
  value: string;
  source: LineHeightSource;
}

type LineHeightProps = {
  fontSize?: string;
  lineHeight?: string;
};

const PAIRED_LINE_HEIGHTS = new Map(
  FONT_SIZE_PRESETS.map((preset) => [
    `${preset.value}${preset.unit}`,
    preset.lineHeight,
  ]),
);

const BREAKPOINTS: Breakpoint[] = ["desktop", "tablet", "mobile"];

/**
 * The paired default for a stored font size.
 *
 * Only an exact match of the preset's value and unit counts: `1.5rem` pairs,
 * `24px` is a custom value and stays unpaired.
 */
export const getPairedLineHeight = (
  fontSize?: string,
): string | undefined => {
  const value = fontSize?.trim();

  if (!value) return undefined;

  return PAIRED_LINE_HEIGHTS.get(value);
};

const getExplicitLineHeightResolution = (
  props?: LineHeightProps,
): LineHeightResolution | undefined => {
  const override = props?.lineHeight?.trim();

  if (override) return { value: override, source: "override" };

  return undefined;
};

/**
 * What one breakpoint decides by itself: an explicit override wins over the
 * paired default of its font-size preset. The wider breakpoint's resolution
 * carries down the ladder when neither is present.
 */
export const getLocalLineHeightResolution = (
  props?: LineHeightProps,
): LineHeightResolution | undefined => {
  const override = getExplicitLineHeightResolution(props);

  if (override) return override;

  const paired = getPairedLineHeight(props?.fontSize);

  if (paired) return { value: paired, source: "paired" };

  return undefined;
};

/**
 * The resolution in effect at `viewport`, following the responsive ladder:
 * current override, current paired default, wider override, wider paired
 * default, then unset.
 *
 * A state resolves its own line height with `paired: false`: an unset Hover
 * line height falls back to the base value, even when Hover changes the font
 * size to a preset, rather than pairing a default the author did not author.
 */
export const resolveLineHeightAt = (
  data: Partial<Record<Breakpoint, LineHeightProps>> | undefined,
  viewport: Breakpoint,
  { paired = true }: { paired?: boolean } = {},
): LineHeightResolution | undefined => {
  let resolved: LineHeightResolution | undefined;
  const limit = BREAKPOINTS.indexOf(viewport);

  for (let index = 0; index <= limit; index += 1) {
    const props = data?.[BREAKPOINTS[index]];
    const local = paired
      ? getLocalLineHeightResolution(props)
      : getExplicitLineHeightResolution(props);

    if (local) resolved = local;
  }

  return resolved;
};
