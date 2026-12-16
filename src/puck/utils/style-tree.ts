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
 * TEMPORARY legacy read path.
 *
 * The previous document shape stored each style group as a top-level prop.
 * Keep reading it only until the one-time document migration has converted
 * every stored Page and Site region version to `styles.base`; remove these
 * fields and the fallback in {@link resolveStyleGroups} in ticket 05.
 */
export type LegacyStyleProps = {
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  decoration?: Responsive<DecorationProps>;
};

export type StyleSource = LegacyStyleProps & {
  styles?: PuckStyles;
};

/**
 * Resolve the authored style groups from a block's props.
 *
 * The editor canvas and the public render both call this function, so the two
 * shapes resolve to the exact same Style variables and layout classes. A
 * canonical `styles.base` group wins as a whole; only a missing group falls
 * back to the legacy top-level prop while the document migration is pending.
 *
 * TEMPORARY: the legacy fallback is removed once stored documents are
 * migrated to `styles.base` (ticket 05).
 */
export function resolveStyleGroups(source: StyleSource): ResolvedStyleGroups {
  const base = source.styles?.base;

  return {
    layout: base?.layout ?? source.layout,
    size: base?.size ?? source.size,
    spacing: base?.spacing ?? source.spacing,
    typography: base?.typography ?? source.typography,
    decoration: base?.decoration ?? source.decoration,
  };
}
