import type { DecorationProps } from "@/puck/fields/decoration";
import type { Responsive } from "@/puck/utils/responsive";

import {
  HOVER_STATE,
  getDecorationStateVars,
} from "@/puck/utils/get-style-vars";
import type {
  PuckStyles,
  StyleStateGroup,
  StyleStateName,
} from "@/puck/utils/style-tree";

export const HOVER_STATE_NAME: StyleStateName = "hover";

/**
 * Hover transition defaults and bounds, shared by the panel and the render.
 * The duration is group-local, stored in seconds, and never responsive.
 */
export const HOVER_TRANSITION_DURATION = {
  default: 0.2,
  min: 0,
  max: 2,
  step: 0.05,
} as const;

/** The custom property the stylesheet reads for a decoration hover duration. */
export const DECORATION_TRANSITION_DURATION_VAR = "--deco-transition-duration";

export function clampHoverTransitionDuration(value: number): number {
  if (!Number.isFinite(value)) return HOVER_TRANSITION_DURATION.default;

  return Math.min(
    HOVER_TRANSITION_DURATION.max,
    Math.max(HOVER_TRANSITION_DURATION.min, value),
  );
}

export type ResolvedDecorationStateStyle = {
  /** Sparse state Style variables, plus the authored duration when present. */
  vars: Record<string, string>;
};

/**
 * Read the authored hover decoration group into its state Style variables.
 *
 * Only sparse overrides are emitted: an unset hover property emits no
 * `--<prop>-h-*` variable, so the stylesheet's fallback chain resolves to the
 * normal value. The authored duration is clamped to the supported range before
 * it reaches CSS; when unset, the stylesheet's 0.2s default applies.
 */
export function resolveDecorationStateStyle(
  styles: PuckStyles | undefined,
): ResolvedDecorationStateStyle {
  const group = styles?.states?.[HOVER_STATE_NAME]?.decoration as
    | StyleStateGroup<DecorationProps>
    | undefined;

  if (!group) return { vars: {} };

  const vars = getDecorationStateVars(
    group.values as Responsive<DecorationProps> | undefined,
    HOVER_STATE,
  );

  if (group.transitionDuration !== undefined) {
    vars[DECORATION_TRANSITION_DURATION_VAR] = `${clampHoverTransitionDuration(
      group.transitionDuration,
    )}s`;
  }

  return { vars };
}
