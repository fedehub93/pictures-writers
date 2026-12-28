import { SeparatorHorizontalIcon } from "lucide-react";
import { createUsePuck } from "@puckeditor/core";

import { PropHeader } from "@/puck/components/prop-header";
import { ValueColorInput } from "@/puck/components/value-color-input";
import { ValueUnitInput } from "@/puck/components/value-unit-input";
import type { DecorationProps } from "@/puck/fields/decoration";
import type { SizeProps } from "@/puck/fields/size";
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

const usePuck = createUsePuck();

type QuickControlsFieldProps = {
  styles?: PuckStyles;
  onStylesChange?: (styles: PuckStyles) => void;
};

/**
 * The Separator's author-facing shortcuts: Width, Color and Weight.
 *
 * Each control aliases a canonical value in `styles.base` at the selected
 * Breakpoint — Width writes `size.width`, Weight writes `size.height` and
 * Color writes `decoration.backgroundColor`. Nothing is stored separately, so
 * the shared Size and Decoration groups below stay in agreement with this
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
  const decorationState: Responsive<DecorationProps> = base.decoration ?? {};

  const sizeCurrent: Partial<SizeProps> = sizeState[viewportKey] ?? {};
  const decorationCurrent: Partial<DecorationProps> =
    decorationState[viewportKey] ?? {};

  const sizeRender = cascadeViewportValues(
    viewportKey,
    sizeState,
    defaultSize,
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
