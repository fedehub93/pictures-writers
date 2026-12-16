import { PaletteIcon } from "lucide-react";
import { createUsePuck } from "@puckeditor/core";

import { withAccordionField } from "@/puck/utils/with-accordion-field";

import { Responsive } from "@/puck/utils/responsive";
import { getViewportKey } from "@/puck/utils/viewports";
import { Breakpoint } from "@/puck/utils/breakpoints";
import { cascadeViewportValues } from "@/puck/utils/cascade-viewport-valuets";
import { createStyleBaseField } from "@/puck/utils/style-base-field";
import { createStyleStateGroupField } from "@/puck/utils/style-state-group-field";

import { DecorationView } from "./ui/view/decoration-view";

export interface DecorationProps {
  opacity?: string;
  backgroundColor?: string;
  borderTopWidth?: string;
  borderRightWidth?: string;
  borderBottomWidth?: string;
  borderLeftWidth?: string;
  borderStyle?: string;
  borderColor?: string;
  borderTopLeftRadius?: string;
  borderTopRightRadius?: string;
  borderBottomLeftRadius?: string;
  borderBottomRightRadius?: string;
}

const defaultDecoration: Record<Breakpoint, DecorationProps> = {
  desktop: {},
  tablet: {},
  mobile: {},
};

const usePuck = createUsePuck();

type DecorationGroupContentProps = {
  onChange: (value: Responsive<DecorationProps>) => void;
  value?: Responsive<DecorationProps>;
};

function DecorationBaseContent({
  onChange,
  value,
}: DecorationGroupContentProps) {
  const currentViewport = usePuck((s) => s.appState.ui.viewports.current);
  const viewportKey = getViewportKey(currentViewport.width);

  const state = value ?? {};
  const currentValues: Partial<DecorationProps> = state[viewportKey] ?? {};

  const renderValues = cascadeViewportValues(
    viewportKey,
    state,
    defaultDecoration,
  );

  const update = (updates: Partial<DecorationProps>) => {
    onChange({
      ...state,
      [viewportKey]: {
        ...currentValues,
        ...updates,
      },
    });
  };

  const resetProp = (key: keyof DecorationProps) => {
    const newViewportState = { ...currentValues };
    delete newViewportState[key];

    onChange({
      ...state,
      [viewportKey]: newViewportState,
    });
  };

  return (
    <DecorationView
      currentValues={currentValues}
      renderValues={renderValues}
      resetProp={resetProp}
      onUpdate={update}
    />
  );
}

/** Base-only Decoration accordion for roots that do not author Hover. */
export const decorationBaseGroupField = withAccordionField(
  "Decoration",
  <PaletteIcon className="size-4 text-muted-foreground" />,
  (props) => (
    <DecorationBaseContent
      {...(props as unknown as DecorationGroupContentProps)}
    />
  ),
);

/**
 * Shared Decoration field, stored under `styles.base.decoration`, with
 * Normal/Hover controls whose sparse overrides live under
 * `styles.states.hover.decoration`.
 */
export const decorationGroupField = createStyleStateGroupField<DecorationProps>({
  label: "Decoration",
  icon: <PaletteIcon className="size-4 text-muted-foreground" />,
  groupKey: "decoration",
  defaultValues: defaultDecoration,
  renderView: (props) => <DecorationView {...props} />,
});

/** Shared Decoration field, stored under `styles.base.decoration`. */
export const DecorationField = createStyleBaseField([
  { key: "decoration", field: decorationGroupField },
]);
