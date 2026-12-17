"use client";
import "client-only";

import { cn } from "@/shared/lib/utils";

import {
  ANIMATION_PRESETS,
  type AnimationPreset,
  type AnimationPresetDefinition,
} from "@/puck/utils/animation";
import { AnimationPreviewDot } from "../animation-preview-dot";

interface AnimationViewProps {
  selectedPreset?: AnimationPreset;
  onSelect: (preset: AnimationPreset | null) => void;
  readOnly?: boolean;
}

const TILE_CLASS =
  "flex min-h-20 flex-col items-center justify-center gap-2 rounded-md border p-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";

function AnimationTile({
  preset,
  selected,
  readOnly,
  onSelect,
}: {
  preset: AnimationPresetDefinition | undefined;
  selected: boolean;
  readOnly?: boolean;
  onSelect: () => void;
}) {
  const label = preset?.label ?? "None";

  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={readOnly}
      data-animation-preset={preset?.id ?? "none"}
      onClick={onSelect}
      className={cn(
        TILE_CLASS,
        selected
          ? "border-primary bg-accent text-foreground"
          : "border-input text-muted-foreground hover:bg-accent/50",
      )}
    >
      <AnimationPreviewDot preset={preset} className="size-3" />
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}

/**
 * The selector grid rendered inside the sidebar dialog.
 *
 * It is a pure view over the closed preset registry: each tile previews the
 * real preset class with a decorative dot, and the selected tile announces its
 * state with `aria-pressed`. Native buttons keep every tile keyboard reachable.
 */
export const AnimationView = ({
  selectedPreset,
  onSelect,
  readOnly,
}: AnimationViewProps) => {
  return (
    <div className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">Animations</h2>
        <p className="text-sm text-muted-foreground">
          Choose an animation preset for this block.
        </p>
      </div>

      <div
        role="group"
        aria-label="Animation presets"
        className="grid grid-cols-2 gap-2 sm:grid-cols-3"
      >
        <AnimationTile
          preset={undefined}
          selected={selectedPreset === undefined}
          readOnly={readOnly}
          onSelect={() => onSelect(null)}
        />
        {ANIMATION_PRESETS.map((preset) => (
          <AnimationTile
            key={preset.id}
            preset={preset}
            selected={selectedPreset === preset.id}
            readOnly={readOnly}
            onSelect={() => onSelect(preset.id)}
          />
        ))}
      </div>
    </div>
  );
};
