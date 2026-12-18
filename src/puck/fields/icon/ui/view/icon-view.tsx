"use client";

import { useId } from "react";

import { Label } from "@/shared/ui/label";
import { Slider } from "@/shared/ui/slider";
import { IconPicker } from "@/shared/ui/icon-picker";

import type { IconProps } from "@/puck/fields/icon";

import {
  clampIconStrokeWidth,
  formatIconStrokeWidth,
  ICON_STROKE_WIDTH,
} from "../../constants";

interface IconViewProps {
  state?: IconProps;
  onUpdate: (values: IconProps) => void;
  /** Effective width shown when the icon has no authored `strokeWidth`. */
  defaultStrokeWidth?: number;
}

export const IconView = ({
  state,
  onUpdate,
  defaultStrokeWidth = ICON_STROKE_WIDTH.default,
}: IconViewProps) => {
  const sliderId = useId();
  const strokeWidth = clampIconStrokeWidth(
    state?.strokeWidth,
    defaultStrokeWidth,
  );

  return (
    <div className="flex flex-col gap-y-3">
      <div>
        <IconPicker
          value={state?.name}
          onValueChange={(val) => onUpdate({ ...(state ?? {}), name: val })}
        />
      </div>
      <div className="flex flex-col gap-y-2">
        <div className="flex items-center justify-between">
          <Label
            htmlFor={sliderId}
            className="text-xs font-normal text-muted-foreground"
          >
            Stroke width
          </Label>
          <span className="text-xs tabular-nums text-muted-foreground">
            {formatIconStrokeWidth(strokeWidth)}
          </span>
        </div>
        <Slider
          id={sliderId}
          aria-label="Stroke width"
          min={ICON_STROKE_WIDTH.min}
          max={ICON_STROKE_WIDTH.max}
          step={ICON_STROKE_WIDTH.step}
          value={[strokeWidth]}
          onValueChange={(values) => {
            const next = values[0];
            if (typeof next === "number") {
              onUpdate({ ...(state ?? {}), strokeWidth: next });
            }
          }}
        />
      </div>
    </div>
  );
};
