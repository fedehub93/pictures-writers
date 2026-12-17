import { createUsePuck, type Field } from "@puckeditor/core";
import { useEffect, useState, type ReactNode } from "react";

import { SegmentedControl } from "@/puck/components/segmented-control";
import { useEditorStore } from "@/puck/editor/store/use-editor-store";
import { Label } from "@/shared/ui/label";
import { Separator } from "@/shared/ui/separator";
import { Slider } from "@/shared/ui/slider";

import type { Breakpoint } from "./breakpoints";
import { cascadeViewportValues } from "./cascade-viewport-valuets";
import type { Responsive } from "./responsive";
import {
  HOVER_STATE_NAME,
  HOVER_TRANSITION_DURATION,
  clampHoverTransitionDuration,
} from "./style-state";
import type { StyleGroupFieldContextProps } from "./style-base-field";
import {
  STYLE_STATES,
  STYLE_STATE_NAMES,
  type StyleState,
  type StyleStateGroup,
  type StyleStateGroupKey,
  type StyleStateName,
} from "./style-tree";
import { getViewportKey } from "./viewports";
import { withAccordionField } from "./with-accordion-field";

const usePuck = createUsePuck();

const EMPTY_DEFAULTS = {
  desktop: {},
  tablet: {},
  mobile: {},
} as Record<Breakpoint, Record<string, unknown>>;

export type StyleStateView = "base" | StyleStateName;

export type StyleStateViewContext<T extends object> = {
  activeState: StyleStateView;
  viewportKey: Breakpoint;
  baseValues: Responsive<T>;
  stateValues: Responsive<T>;
};

const STATE_ITEMS: { value: StyleStateView; title: string }[] = [
  { value: "base", title: "Normal" },
  ...STYLE_STATE_NAMES.map((name) => ({
    value: name as StyleStateView,
    title: STYLE_STATES[name].label,
  })),
];

export type StyleStateGroupFieldOptions<T extends object> = {
  label: string;
  icon?: ReactNode;
  groupKey: StyleStateGroupKey;
  defaultValues: Record<Breakpoint, T>;
  renderView: (
    props: {
      currentValues: Partial<T>;
      renderValues: T;
      resetProp: (key: keyof T) => void;
      onUpdate: (values: Partial<T>) => void;
    },
    context: StyleStateViewContext<T>,
  ) => ReactNode;
};

type StateGroupProps<T extends object> = StyleGroupFieldContextProps & {
  value?: Responsive<T>;
  onChange: (value: Responsive<T>) => void;
  readOnly?: boolean;
};

function formatDuration(seconds: number) {
  return `${Number(seconds.toFixed(2)).toString()}s`;
}

/**
 * One accordion field for an eligible style group, with its group-local
 * Normal/Hover switch and Hover transition-duration slider.
 *
 * The group receives the full style tree from the shared styles adapter so it
 * can write sparse state overrides under `styles.states`. Normal edits keep
 * writing `styles.base` through the group's own `onChange`, preserving the
 * existing controls and their exact stored values.
 */
export function createStyleStateGroupField<T extends object>(
  options: StyleStateGroupFieldOptions<T>,
): Field {
  function StyleStateGroupContent({
    value,
    onChange,
    styles,
    onStylesChange,
  }: StateGroupProps<T>) {
    const currentViewport = usePuck((s) => s.appState.ui.viewports.current);
    const viewportKey = getViewportKey(currentViewport.width);
    const selectedBlockId = usePuck((s) => {
      const id = s.selectedItem?.props?.id;
      return typeof id === "string" ? id : null;
    });

    const [choice, setChoice] = useState<{
      blockId: string | null;
      state: StyleStateView;
    }>({ blockId: selectedBlockId, state: "base" });

    if (choice.blockId !== selectedBlockId) {
      setChoice({ blockId: selectedBlockId, state: "base" });
    }

    const activeState: StyleStateView =
      choice.blockId === selectedBlockId ? choice.state : "base";
    const resolvedGroupKey = options.groupKey;
    const baseState = (value ?? {}) as Responsive<T>;
    const hoverGroup = styles?.states?.[HOVER_STATE_NAME]?.[
      resolvedGroupKey
    ] as StyleStateGroup<T> | undefined;
    const hoverValues = (hoverGroup?.values ?? {}) as Responsive<T>;
    const hoverCurrent = (hoverValues[viewportKey] ?? {}) as Partial<T>;
    const baseCurrent = (baseState[viewportKey] ?? {}) as Partial<T>;

    const baseRenderValues = cascadeViewportValues(
      viewportKey,
      baseState,
      options.defaultValues,
    );
    const hoverRenderValues = {
      ...baseRenderValues,
      ...cascadeViewportValues(
        viewportKey,
        hoverValues,
        EMPTY_DEFAULTS as Record<Breakpoint, T>,
      ),
    } as T;

    const writeHoverGroup = (nextGroup: StyleStateGroup<T> | undefined) => {
      const nextStyles = { ...(styles ?? {}) };
      const states = { ...(nextStyles.states ?? {}) };
      const hoverState = { ...(states.hover ?? {}) } as StyleState;
      const mutableHover = hoverState as unknown as Record<
        string,
        StyleStateGroup<unknown> | undefined
      >;

      if (nextGroup === undefined) delete mutableHover[resolvedGroupKey];
      else mutableHover[resolvedGroupKey] = nextGroup;

      if (Object.keys(hoverState).length > 0) states.hover = hoverState;
      else delete states.hover;

      if (Object.keys(states).length > 0) nextStyles.states = states;
      else delete nextStyles.states;

      onStylesChange?.(nextStyles);
    };

    const updateHover = (updates: Partial<T>) => {
      const nextCurrent: Record<string, unknown> = { ...hoverCurrent };

      for (const [key, nextValue] of Object.entries(updates)) {
        if (nextValue === undefined) delete nextCurrent[key];
        else nextCurrent[key] = nextValue;
      }

      const nextValues: Responsive<T> = { ...hoverValues };
      if (Object.keys(nextCurrent).length > 0) {
        nextValues[viewportKey] = nextCurrent as T;
      } else {
        delete nextValues[viewportKey];
      }

      const nextGroup: StyleStateGroup<T> = { ...(hoverGroup ?? {}) };
      if (Object.keys(nextValues).length > 0) nextGroup.values = nextValues;
      else delete nextGroup.values;

      if (
        nextGroup.values === undefined &&
        nextGroup.transitionDuration === undefined
      ) {
        writeHoverGroup(undefined);
      } else {
        writeHoverGroup(nextGroup);
      }
    };

    const resetHoverProp = (key: keyof T) => {
      updateHover({ [key]: undefined } as Partial<T>);
    };

    const setDuration = (seconds: number) => {
      writeHoverGroup({
        ...(hoverGroup ?? {}),
        transitionDuration: clampHoverTransitionDuration(seconds),
      });
    };

    const selectState = (nextState: StyleStateView) => {
      setChoice({ blockId: selectedBlockId, state: nextState });

      if (selectedBlockId) {
        useEditorStore
          .getState()
          .setStyleStatePreviewGroup(
            selectedBlockId,
            resolvedGroupKey,
            nextState === "hover" ? "hover" : null,
          );
      }
    };

    useEffect(() => {
      if (!selectedBlockId) return;

      return () => {
        useEditorStore
          .getState()
          .clearStyleStatePreviewGroup(selectedBlockId, resolvedGroupKey);
      };
    }, [selectedBlockId, resolvedGroupKey]);

    const hoverDuration =
      hoverGroup?.transitionDuration === undefined
        ? HOVER_TRANSITION_DURATION.default
        : clampHoverTransitionDuration(hoverGroup.transitionDuration);

    const viewProps =
      activeState === "base"
        ? {
            currentValues: baseCurrent,
            renderValues: baseRenderValues,
            resetProp: (key: keyof T) => {
              const nextViewport = { ...baseCurrent };
              delete nextViewport[key];
              onChange({ ...baseState, [viewportKey]: nextViewport });
            },
            onUpdate: (updates: Partial<T>) => {
              onChange({
                ...baseState,
                [viewportKey]: {
                  ...baseCurrent,
                  ...updates,
                },
              });
            },
          }
        : {
            currentValues: hoverCurrent,
            renderValues: hoverRenderValues,
            resetProp: resetHoverProp,
            onUpdate: updateHover,
          };

    const sliderId = `${options.label.toLowerCase()}-transition-duration`;

    return (
      <>
        <div className="px-1 pb-2">
          <SegmentedControl<StyleStateView>
            name={`${options.label.toLowerCase()}-state`}
            value={activeState}
            onChange={selectState}
            items={STATE_ITEMS}
          />
        </div>

        {options.renderView(viewProps, {
          activeState,
          viewportKey,
          baseValues: baseState,
          stateValues: activeState === "base" ? baseState : hoverValues,
        })}

        {activeState === "hover" ? (
          <div className="flex flex-col gap-y-2 px-1 pt-1">
            <Separator className="mb-1" />
            <div className="flex items-center justify-between">
              <Label
                htmlFor={sliderId}
                className="text-xs font-normal text-muted-foreground"
              >
                Transition duration
              </Label>
              <span className="text-xs tabular-nums text-muted-foreground">
                {formatDuration(hoverDuration)}
              </span>
            </div>
            <Slider
              id={sliderId}
              aria-label="Transition duration"
              min={HOVER_TRANSITION_DURATION.min}
              max={HOVER_TRANSITION_DURATION.max}
              step={HOVER_TRANSITION_DURATION.step}
              value={[hoverDuration]}
              onValueChange={(values) => {
                const next = values[0];
                if (typeof next === "number") setDuration(next);
              }}
            />
          </div>
        ) : null}
      </>
    );
  }

  return withAccordionField(
    options.label,
    options.icon,
    (props) => (
      <StyleStateGroupContent
        {...(props as unknown as StateGroupProps<T>)}
      />
    ),
  );
}
