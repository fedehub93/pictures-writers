"use client";
import "client-only";

import { useState } from "react";

import type { CustomField, Field } from "@puckeditor/core";
import { SparklesIcon } from "lucide-react";

import { withAccordionField } from "@/puck/utils/with-accordion-field";
import {
  getAnimationPreset,
  parseAnimationValue,
  type AnimationPreset,
  type AnimationValue,
} from "@/puck/utils/animation";
import { SidebarDialog } from "@/shared/components/sidebar-dialog";
import { Button } from "@/shared/ui/button";

import { AnimationPreviewDot } from "./ui/animation-preview-dot";
import { AnimationView } from "./ui/view/animation-view";

type AnimationFieldRenderProps = {
  value?: AnimationValue;
  onChange: (value: AnimationValue | undefined) => void;
  readOnly?: boolean;
};

function AnimationSummary({ value }: { value?: unknown }) {
  const parsed = parseAnimationValue(value);
  const preset = getAnimationPreset(parsed?.preset);

  return (
    <span
      data-animation-summary
      className="flex items-center gap-x-1.5 text-xs font-normal text-muted-foreground"
    >
      {preset ? <AnimationPreviewDot preset={preset} /> : null}
      <span>{preset?.label ?? "None"}</span>
    </span>
  );
}

function AnimationFieldContent({
  value,
  onChange,
  readOnly,
}: AnimationFieldRenderProps) {
  const [open, setOpen] = useState(false);

  const parsed = parseAnimationValue(value);
  const selectedPreset = parsed?.preset;
  const selectedDefinition = getAnimationPreset(selectedPreset);
  const currentLabel = selectedDefinition?.label ?? "None";

  const selectPreset = (preset: AnimationPreset | null) => {
    if (preset === null) {
      onChange(undefined);
    } else if (parsed?.trigger === "hover") {
      onChange({ preset, trigger: "hover" });
    } else {
      onChange({ preset });
    }

    setOpen(false);
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-md border p-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-x-1.5 text-xs font-medium">
            <AnimationPreviewDot preset={selectedDefinition} />
            {currentLabel}
          </span>
          <span className="text-xs text-muted-foreground">
            Choose an animation preset.
          </span>
        </div>
        <Button
          type="button"
          size="xs"
          variant="outline"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`Choose animation: ${currentLabel}`}
          disabled={readOnly}
          onClick={() => setOpen(true)}
        >
          <SparklesIcon data-icon="inline-start" />
          Choose animation
        </Button>
      </div>

      <SidebarDialog
        open={open}
        onOpenChange={setOpen}
        title="Animations"
        description="Choose an animation preset for this block."
      >
        {open ? (
          <AnimationView
            selectedPreset={selectedPreset}
            readOnly={readOnly}
            onSelect={selectPreset}
          />
        ) : null}
      </SidebarDialog>
    </>
  );
}

/**
 * Shared Animations accordion for a block's properties panel.
 *
 * The field stores one sparse `animation` value beside `styles`: a preset name
 * and, when needed, its trigger. The panel keeps a summary of the current
 * preset with a live preview dot and opens the selector dialog on demand.
 * Selecting a tile applies it and closes immediately; None removes the value.
 */
export const AnimationField = withAccordionField(
  "Animations",
  <SparklesIcon className="size-4 text-muted-foreground" />,
  (props) => {
    const { value, onChange, readOnly } =
      props as unknown as AnimationFieldRenderProps;

    return (
      <AnimationFieldContent
        value={value}
        onChange={onChange}
        readOnly={readOnly}
      />
    );
  },
  false,
  (props) => (
    <AnimationSummary
      value={(props as unknown as AnimationFieldRenderProps).value}
    />
  ),
) as Field<AnimationValue | undefined> & CustomField<AnimationValue | undefined>;
