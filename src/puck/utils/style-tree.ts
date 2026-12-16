import type { DecorationProps } from "@/puck/fields/decoration";
import type { LayoutValue } from "@/puck/fields/layout";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { TypographyProps } from "@/puck/fields/typography";
import type { Responsive } from "@/puck/utils/responsive";

/**
 * The authored style groups of a block in the canonical state-first style
 * tree. Every group keeps the existing responsive Breakpoint model; the State
 * stays the outer axis (`styles.states`) so a state only stores overrides of
 * these base groups.
 */
export type StyleBase = {
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  decoration?: Responsive<DecorationProps>;
};

/** Known CSS visual states. Hover is the only reserved authored state so far. */
export type StyleStateName = "hover";

/**
 * Typed registry of the supported CSS visual states. A new state starts here
 * with its CSS selector, its Style-variable infix and its preview label; the
 * panel never accepts a free-form selector.
 */
export const STYLE_STATES: Record<
  StyleStateName,
  { label: string; selector: string; infix: string }
> = {
  hover: { label: "Hover", selector: ":hover", infix: "h" },
};

export const STYLE_STATE_NAMES = Object.keys(STYLE_STATES) as StyleStateName[];

/**
 * One state's override of an eligible group. Values are sparse: a missing
 * property or Breakpoint falls back to the base group. The transition
 * duration is group-local and not responsive.
 */
export type StyleStateGroup<T> = {
  values?: Responsive<T>;
  /** Transition duration in seconds. */
  transitionDuration?: number;
};

export type StyleState = {
  decoration?: StyleStateGroup<DecorationProps>;
  typography?: StyleStateGroup<TypographyProps>;
};

export type StyleStateGroupKey = keyof StyleState;

/**
 * Canonical Puck style tree stored on a block (and on a document root):
 * authored base groups under `base`, sparse state overrides under `states`.
 */
export type PuckStyles = {
  base?: StyleBase;
  states?: Partial<Record<StyleStateName, StyleState>>;
};

export type ResolvedStyleGroups = {
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  decoration?: Responsive<DecorationProps>;
};

/**
 * Resolve the authored style groups from a block's `styles` prop.
 *
 * The editor canvas and the public render both call this function, so both
 * paths read the canonical `styles.base` shape exclusively. Absence means
 * inherit: a legacy top-level style prop is not consulted, because falling
 * back to an older stored shape would resurrect a value the author deleted.
 */
export function resolveStyleGroups(
  styles: PuckStyles | undefined,
): ResolvedStyleGroups {
  const base = styles?.base;

  return {
    layout: base?.layout,
    size: base?.size,
    spacing: base?.spacing,
    typography: base?.typography,
    decoration: base?.decoration,
  };
}
