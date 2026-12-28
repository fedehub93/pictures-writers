import { SeparatorHorizontalIcon } from "lucide-react";
import { createUsePuck } from "@puckeditor/core";

import { PropHeader } from "@/puck/components/prop-header";
import { SegmentedControl } from "@/puck/components/segmented-control";
import { ValueColorInput } from "@/puck/components/value-color-input";
import { ValueUnitInput } from "@/puck/components/value-unit-input";
import type { DecorationProps } from "@/puck/fields/decoration";
import type { SizeProps } from "@/puck/fields/size";
import {
  defaultSpacing,
  type SpacingProps,
} from "@/puck/fields/spacing";
import type { Breakpoint } from "@/puck/utils/breakpoints";
import { cascadeViewportValues } from "@/puck/utils/cascade-viewport-valuets";
import type { Responsive } from "@/puck/utils/responsive";
import type { PuckStyles } from "@/puck/utils/style-tree";
import { getViewportKey } from "@/puck/utils/viewports";
import { withAccordionField } from "@/puck/utils/with-accordion-field";

const defaultSize: Record<Breakpoint, SizeProps> = {
  desktop: {},
  tablet: {},
  mobile: {},
};

const defaultDecoration: Record<Breakpoint, DecorationProps> = {
  desktop: {},
  tablet: {},
  mobile: {},
};

type Alignment = "left" | "center" | "right";

const ALIGNMENT_ITEMS: { value: Alignment; title: string }[] = [
  { value: "left", title: "Left" },
  { value: "center", title: "Center" },
  { value: "right", title: "Right" },
];

/**
 * Compare spacing values the way the rendered box does: an absent margin is
 * zero, and any unit on zero is equivalent (for example `0px` and `0`).
 */
function normalizeSpacingValue(value: string | undefined) {
  const trimmed = value?.trim().toLowerCase();
  if (!trimmed) return "0";
  if (/^[-+]?0+(?:\.0+)?(?:[a-z%]+)?$/.test(trimmed)) return "0";
  return trimmed;
}

function resolveAlignment(
  marginLeft: string | undefined,
  marginRight: string | undefined,
): Alignment | "custom" {
  const left = normalizeSpacingValue(marginLeft);
  const right = normalizeSpacingValue(marginRight);

  if (left === "0" && right === "0") return "left";
  if (left === "auto" && right === "auto") return "center";
  if (left === "auto" && right === "0") return "right";
  return "custom";
}

const usePuck = createUsePuck();

type QuickControlsFieldProps = {
  styles?: PuckStyles;
  onStylesChange?: (styles: PuckStyles) => void;
};

/**
 * The Separator's author-facing shortcuts: Width, Alignment, Color, Weight and
 * Gap.
 *
 * Each control aliases a canonical value in `styles.base` at the selected
 * Breakpoint — Width writes `size.width`, Weight writes `size.height`, Color
 * writes `decoration.backgroundColor`, Gap writes both vertical Spacing
 * margins and Alignment writes both horizontal Spacing margins. Nothing is
 * stored separately, so the shared groups below stay in agreement with this
 * accordion.
 */
function SeparatorQuickControlsContent({
  styles,
  onStylesChange,
}: QuickControlsFieldProps) {
  const currentViewport = usePuck((s) => s.appState.ui.viewports.current);
  const viewportKey = getViewportKey(currentViewport.width);

  const currentStyles = styles ?? {};
  const base = currentStyles.base ?? {};

  const sizeState: Responsive<SizeProps> = base.size ?? {};
  const spacingState: Responsive<SpacingProps> = base.spacing ?? {};
  const decorationState: Responsive<DecorationProps> = base.decoration ?? {};

  const sizeCurrent: Partial<SizeProps> = sizeState[viewportKey] ?? {};
  const spacingCurrent: Partial<SpacingProps> = spacingState[viewportKey] ?? {};
  const decorationCurrent: Partial<DecorationProps> =
    decorationState[viewportKey] ?? {};

  const sizeRender = cascadeViewportValues(
    viewportKey,
    sizeState,
    defaultSize,
  );
  const spacingRender = cascadeViewportValues(
    viewportKey,
    spacingState,
    defaultSpacing,
  );
  const decorationRender = cascadeViewportValues(
    viewportKey,
    decorationState,
    defaultDecoration,
  );

  const writeSize = (key: keyof SizeProps, value: string | undefined) => {
    const nextViewport = { ...sizeCurrent };
    if (value) nextViewport[key] = value;
    else delete nextViewport[key];

    onStylesChange?.({
      ...currentStyles,
      base: {
        ...base,
        size: {
          ...sizeState,
          [viewportKey]: nextViewport,
        },
      },
    });
  };

  const writeSpacing = (
    updates: Partial<Record<keyof SpacingProps, string | undefined>>,
  ) => {
    const nextViewport = { ...spacingCurrent };

    for (const key of Object.keys(updates) as (keyof SpacingProps)[]) {
      const value = updates[key];
      if (value) nextViewport[key] = value;
      else delete nextViewport[key];
    }

    onStylesChange?.({
      ...currentStyles,
      base: {
        ...base,
        spacing: {
          ...spacingState,
          [viewportKey]: nextViewport,
        },
      },
    });
  };

  const writeDecoration = (
    key: keyof DecorationProps,
    value: string | undefined,
  ) => {
    const nextViewport = { ...decorationCurrent };
    if (value) nextViewport[key] = value;
    else delete nextViewport[key];

    onStylesChange?.({
      ...currentStyles,
      base: {
        ...base,
        decoration: {
          ...decorationState,
          [viewportKey]: nextViewport,
        },
      },
    });
  };

  const alignment = resolveAlignment(
    spacingRender.marginLeft,
    spacingRender.marginRight,
  );
  const alignmentModified =
    spacingCurrent.marginLeft !== undefined ||
    spacingCurrent.marginRight !== undefined;

  const gapTop = normalizeSpacingValue(spacingRender.marginTop);
  const gapBottom = normalizeSpacingValue(spacingRender.marginBottom);
  const gapMixed = gapTop !== gapBottom;
  const rawGap = spacingRender.marginTop ?? spacingRender.marginBottom;
  const gapValue = gapMixed ? "" : rawGap !== undefined ? gapTop : "";
  const gapModified =
    spacingCurrent.marginTop !== undefined ||
    spacingCurrent.marginBottom !== undefined;

  return (
    <div className="flex flex-col gap-y-4 p-1">
      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="width"
          label="Width"
          isModified={sizeCurrent.width !== undefined}
          onReset={() => writeSize("width", undefined)}
        />
        <ValueUnitInput
          name="width"
          value={sizeRender.width ?? ""}
          onChange={(newVal) => writeSize("width", newVal || undefined)}
          placeholder="100%"
          defaultUnit="%"
        />
      </div>

      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="alignment"
          label="Alignment"
          isModified={alignmentModified}
          onReset={() =>
            writeSpacing({
              marginLeft: undefined,
              marginRight: undefined,
            })
          }
        />
        <SegmentedControl<Alignment>
          name="alignment"
          value={alignment === "custom" ? "" : alignment}
          onChange={(value) =>
            writeSpacing({
              marginLeft: value === "left" ? "0px" : "auto",
              marginRight: value === "center" ? "auto" : "0px",
            })
          }
          items={ALIGNMENT_ITEMS}
        />
        {alignment === "custom" ? (
          <span className="text-xs text-muted-foreground">Custom</span>
        ) : null}
      </div>

      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="color"
          label="Color"
          isModified={decorationCurrent.backgroundColor !== undefined}
          onReset={() => writeDecoration("backgroundColor", undefined)}
        />
        <ValueColorInput
          name="color"
          value={decorationRender.backgroundColor ?? ""}
          onChange={(newVal) =>
            writeDecoration("backgroundColor", newVal || undefined)
          }
          placeholder="var(--border)"
        />
      </div>

      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="weight"
          label="Weight"
          isModified={sizeCurrent.height !== undefined}
          onReset={() => writeSize("height", undefined)}
        />
        <ValueUnitInput
          name="weight"
          value={sizeRender.height ?? ""}
          onChange={(newVal) => writeSize("height", newVal || undefined)}
          placeholder="2px"
        />
      </div>

      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="gap"
          label="Gap"
          isModified={gapModified}
          onReset={() =>
            writeSpacing({
              marginTop: undefined,
              marginBottom: undefined,
            })
          }
        />
        <ValueUnitInput
          name="gap"
          value={gapValue}
          onChange={(newVal) =>
            writeSpacing({
              marginTop: newVal || undefined,
              marginBottom: newVal || undefined,
            })
          }
          placeholder={gapMixed ? "Mixed" : "0"}
          defaultUnit="px"
        />
      </div>
    </div>
  );
}

/** Leading quick-control accordion on the Separator, open by default. */
export const separatorQuickControlsField = withAccordionField(
  "Separator",
  <SeparatorHorizontalIcon className="size-4 text-muted-foreground" />,
  (props) => (
    <SeparatorQuickControlsContent
      {...(props as unknown as QuickControlsFieldProps)}
    />
  ),
  true,
);
