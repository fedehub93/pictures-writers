/**
 * The closed registry of code-defined animation presets.
 *
 * Every place that reads, writes, renders or previews an animation takes its
 * preset ids, labels and classes from this module. No free-form class name,
 * custom CSS or arbitrary preset is accepted: an unknown or malformed stored
 * value renders no animation at all.
 */
export type AnimationPreset =
  | "bounce"
  | "pulse"
  | "float"
  | "spin"
  | "shake"
  | "wobble"
  | "swing"
  | "heartbeat";

export type AnimationTrigger = "always" | "hover";

export type AnimationValue = {
  preset?: AnimationPreset;
  /** Stored only when hover; omitted means "always". */
  trigger?: "hover";
};

export type AnimationPresetDefinition = {
  id: AnimationPreset;
  label: string;
  className: string;
};

export const ANIMATION_HOVER_CLASS = "puck-anim-hover";

export const ANIMATION_PRESETS: readonly AnimationPresetDefinition[] = [
  { id: "bounce", label: "Bounce", className: "puck-anim-bounce" },
  { id: "pulse", label: "Pulse", className: "puck-anim-pulse" },
  { id: "float", label: "Float", className: "puck-anim-float" },
  { id: "spin", label: "Spin", className: "puck-anim-spin" },
  { id: "shake", label: "Shake", className: "puck-anim-shake" },
  { id: "wobble", label: "Wobble", className: "puck-anim-wobble" },
  { id: "swing", label: "Swing", className: "puck-anim-swing" },
  { id: "heartbeat", label: "Heartbeat", className: "puck-anim-heartbeat" },
];

const PRESET_BY_ID = new Map<string, AnimationPresetDefinition>(
  ANIMATION_PRESETS.map((preset) => [preset.id, preset]),
);

export function isAnimationPreset(value: unknown): value is AnimationPreset {
  return typeof value === "string" && PRESET_BY_ID.has(value);
}

export function getAnimationPreset(
  preset: unknown,
): AnimationPresetDefinition | undefined {
  return typeof preset === "string" ? PRESET_BY_ID.get(preset) : undefined;
}

export type ValidatedAnimation = {
  preset: AnimationPreset;
  /** Only the sparse hover trigger is storable; omitted means always. */
  trigger?: "hover";
};

/**
 * Validate a stored animation value without ever throwing.
 *
 * A value is valid only when it is a plain object carrying a registry preset
 * and, when present, the sparse `"hover"` trigger. Anything else - including an
 * explicitly stored `"always"` - returns `null`, so callers render the block as
 * if no animation were authored.
 */
export function parseAnimationValue(
  value: unknown,
): ValidatedAnimation | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const preset = record.preset;
  if (!isAnimationPreset(preset)) return null;

  const trigger = record.trigger;
  if (trigger !== undefined && trigger !== "hover") return null;

  return trigger === undefined ? { preset } : { preset, trigger: "hover" };
}

/**
 * The closed-registry class string for a stored animation value.
 *
 * Returns `puck-anim-<preset>` for a valid preset and appends
 * `puck-anim-hover` when the trigger is hover. Absent, unknown, malformed or
 * unrecognized values return an empty string and never throw.
 */
export function getAnimationClassName(value: unknown): string {
  const parsed = parseAnimationValue(value);
  if (!parsed) return "";

  const definition = PRESET_BY_ID.get(parsed.preset);
  if (!definition) return "";

  return parsed.trigger === "hover"
    ? `${definition.className} ${ANIMATION_HOVER_CLASS}`
    : definition.className;
}
