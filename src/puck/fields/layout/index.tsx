import type { ReactNode } from "react";
import { LayoutDashboardIcon } from "lucide-react";
import { createUsePuck } from "@puckeditor/core";

import { parseHtmlTagChoice } from "@/puck/lib/html-tag";
import { withAccordionField } from "@/puck/utils/with-accordion-field";

import { getViewportKey } from "@/puck/utils/viewports";
import { Breakpoint } from "@/puck/utils/breakpoints";
import { cascadeViewportValues } from "@/puck/utils/cascade-viewport-valuets";
import { createStyleBaseField } from "@/puck/utils/style-base-field";

import { LayoutView } from "./ui/view/layout";
import type {
  AlignItems,
  DisplayType,
  FlexDirection,
  JustifyContent,
  LayoutValue,
} from "./types";

export type { LayoutValue } from "./types";

export interface LayoutProps {
  display?: DisplayType;
  flexDirection?: FlexDirection;
  flexWrap?: string;
  justifyContent?: JustifyContent;
  alignItems?: AlignItems;
  alignContent?: string;
  justifyItems?: string;
  alignSelf?: string;
  rowGap?: string;
  columnGap?: string;
  gridTemplateColumns?: string;
  gridTemplateRows?: string;
}

const defaultDisplay: Record<Breakpoint, LayoutProps> = {
  desktop: {},
  tablet: {},
  mobile: {},
};

const usePuck = createUsePuck();

interface LayoutFieldOptions {
  /**
   * Blocks without children only expose the display control: flex and grid
   * settings could not have an effect on them.
   */
  showContainerControls?: boolean;
  /**
   * When false, the display control omits `none`. The root variant uses it.
   */
  allowHidden?: boolean;
  /**
   * The document root is not a link destination, so it excludes the CSS ID.
   */
  showCssId?: boolean;
  /**
   * Only the Container may become another HTML element, so the HTML tag
   * control is opt-in per block.
   */
  showHtmlTag?: boolean;
  /**
   * Extra controls rendered inside the Layout group directly under the HTML
   * tag select while the chosen tag is the anchor (the Container's Smart link).
   */
  renderAfterHtmlTag?: () => ReactNode;
}

export const createLayoutGroupField = ({
  showContainerControls = true,
  allowHidden = true,
  showCssId = true,
  showHtmlTag = false,
  renderAfterHtmlTag,
}: LayoutFieldOptions = {}) =>
  withAccordionField(
    "Layout",
    <LayoutDashboardIcon className="size-4 text-muted-foreground" />,
    ({
      onChange,
      value,
    }: {
      onChange: (value: LayoutValue) => void;
      value?: LayoutValue;
    }) => {
      const currentViewport = usePuck((s) => s.appState.ui.viewports.current);
      const viewportKey = getViewportKey(currentViewport.width);

      const state = value ?? {};
      const currentValues: Partial<LayoutProps> = state[viewportKey] ?? {};
      const renderValues = cascadeViewportValues(
        viewportKey,
        state,
        defaultDisplay,
      );

      const update = (updates: Partial<LayoutProps>) => {
        onChange({
          ...state,
          [viewportKey]: {
            ...currentValues,
            ...updates,
          },
        });
      };

      const updateDisplay = (display?: DisplayType) => {
        onChange({
          ...state,
          [viewportKey]: {
            display,
          },
        });
      };

      const resetProp = (key: keyof LayoutProps) => {
        const newViewportState = { ...currentValues };
        delete newViewportState[key];

        onChange({
          ...state,
          [viewportKey]: newViewportState,
        });
      };

      const updateHtmlTag = (next: string) => {
        const nextState: LayoutValue = { ...state };
        const stored = parseHtmlTagChoice(next);

        if (stored) {
          nextState.htmlTag = stored;
        } else {
          delete nextState.htmlTag;
        }

        onChange(nextState);
      };

      return (
        <LayoutView
          currentValues={currentValues}
          renderValues={renderValues}
          resetProp={resetProp}
          onUpdateDisplay={updateDisplay}
          onUpdate={update}
          cssId={state.cssId}
          onCssIdChange={(nextCssId) =>
            onChange({ ...state, cssId: nextCssId || undefined })
          }
          htmlTag={state.htmlTag}
          onHtmlTagChange={updateHtmlTag}
          showContainerControls={showContainerControls}
          allowHidden={allowHidden}
          showCssId={showCssId}
          showHtmlTag={showHtmlTag}
          renderAfterHtmlTag={renderAfterHtmlTag}
        />
      );
    },
  );

/**
 * Layout accordion for blocks that contain other blocks (the Container and the
 * Top bar slot): display, flex and grid controls.
 */
export const layoutGroupField = createLayoutGroupField();

/**
 * Layout accordion for leaf blocks: the display control only, so responsive
 * visibility is available everywhere without exposing controls that could not
 * have an effect.
 */
export const displayOnlyLayoutGroupField = createLayoutGroupField({
  showContainerControls: false,
});

/**
 * Layout accordion for the document root (Page, Header and Footer): flex and
 * grid controls like a Container, but no `None` option because the root is
 * never hidden.
 */
export const rootLayoutGroupField = createLayoutGroupField({
  allowHidden: false,
  showCssId: false,
});

/** Shared Layout field, stored under `styles.base.layout`. */
export const LayoutField = createStyleBaseField([
  { key: "layout", field: layoutGroupField },
]);

/** Shared display-only Layout field, stored under `styles.base.layout`. */
export const DisplayOnlyLayoutField = createStyleBaseField([
  { key: "layout", field: displayOnlyLayoutGroupField },
]);

/** Shared root Layout field, stored under `styles.base.layout`. */
export const RootLayoutField = createStyleBaseField([
  { key: "layout", field: rootLayoutGroupField },
]);
