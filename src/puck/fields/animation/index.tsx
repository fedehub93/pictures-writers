"use client";
import "client-only";

import { useState } from "react";

import { createUsePuck, type CustomField, type Field } from "@puckeditor/core";
import { SparklesIcon } from "lucide-react";

import { SegmentedControl } from "@/puck/components/segmented-control";
import { ANIMATION_PREVIEW_GROUP } from "@/puck/editor/store/use-editor-store";
import { useStyleStatePreviewGroup } from "@/puck/editor/style-state/use-style-state-preview-group";
import { withAccordionField } from "@/puck/utils/with-accordion-field";
import {
  getAnimationPreset,
  parseAnimationValue,
  type AnimationPreset,
  type AnimationTrigger,
  type AnimationValue,
} from "@/puck/utils/animation";
import { SidebarDialog } from "@/shared/components/sidebar-dialog";
import { Button } from "@/shared/ui/button";

import { AnimationPreviewDot } from "./ui/animation-preview-dot";
import { AnimationView } from "./ui/view/animation-view";

const usePuck = createUsePuck();

const TRIGGER_ITEMS: { value: AnimationTrigger; title: string }[] = [
  { value: "always", title: "Always" },
  { value: "hover", title: "On hover" },
];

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

/**
 * The temporary hover preview for a hover-triggered preset.
 *
 * It only writes the session-only animation preview group: the editor gate
 * marks the selected block root with `data-puck-state="hover"` and the shared
 * stylesheet plays the preset, without touching the stored style tree or the
 * Puck document. Moving the selection or leaving the field clears the group.
 */
function AnimationHoverPreview({ readOnly }: { readOnly?: boolean }) {
  const selectedBlockId = usePuck((state) => {
    const id = state.selectedItem?.props?.id;
    return typeof id === "string" ? id : null;
  });
  const { active: previewActive, setPreview } = useStyleStatePreviewGroup(
    selectedBlockId,
    ANIMATION_PREVIEW_GROUP,
  );

  const togglePreview = () => {
    setPreview(previewActive ? null : "hover");
  };

  return (
    <Button
      type="button"
      size="xs"
      variant="outline"
      aria-pressed={previewActive}
      className={
        previewActive ? "border-primary bg-accent text-foreground" : undefined
      }
      disabled={readOnly || !selectedBlockId}
      onClick={togglePreview}
    >
      Preview on hover
    </Button>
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
  const activeTrigger: AnimationTrigger =
    parsed?.trigger === "hover" ? "hover" : "always";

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

  const selectTrigger = (nextTrigger: AnimationTrigger) => {
    if (!parsed) return;

    if (nextTrigger === "hover") {
      onChange({ preset: parsed.preset, trigger: "hover" });
    } else {
      onChange({ preset: parsed.preset });
    }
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

      {selectedDefinition ? (
        <div className="flex flex-col gap-2 rounded-md border p-3">
          <span className="text-xs font-medium">When</span>
          <SegmentedControl<AnimationTrigger>
            name="animation-trigger"
            value={activeTrigger}
            onChange={selectTrigger}
            items={TRIGGER_ITEMS}
          />
          {activeTrigger === "hover" ? (
            <AnimationHoverPreview readOnly={readOnly} />
          ) : null}
        </div>
      ) : null}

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
