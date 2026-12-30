"use client";
import "client-only";

import { PropHeader } from "@/puck/components/prop-header";
import { SegmentedControl } from "@/puck/components/segmented-control";
import { TextInput } from "@/puck/components/text-input";
import { ValueUnitInput } from "@/puck/components/value-unit-input";
import { IconView } from "@/puck/fields/icon/ui/view/icon-view";
import {
  BUTTON_DEFAULT_VARIANT,
  BUTTON_ICON_DEFAULT_POSITION,
  BUTTON_ICON_DEFAULT_SPACING,
  BUTTON_VARIANTS,
} from "@/puck/blocks/Button/constants";
import type {
  ButtonIconPosition,
  ButtonVariant,
} from "@/puck/blocks/Button/types";
import type { ContentFieldRenderProps } from "@/puck/utils/with-content-field";

import type { ActionButtonContentProps } from "./types";

const VARIANT_TITLES: Record<ButtonVariant, string> = {
  primary: "Primary",
  secondary: "Secondary",
  outline: "Outline",
  ghost: "Ghost",
};

const VARIANT_ITEMS: { value: ButtonVariant; title: string }[] =
  BUTTON_VARIANTS.map((value) => ({ value, title: VARIANT_TITLES[value] }));

/**
 * The Action button's visual section. It mirrors the Button's variant, text
 * and icon controls without the Smart link editor: the action catalog owns
 * what the button does.
 */
export const ActionButtonContentView = ({
  value,
  update,
  reset,
}: ContentFieldRenderProps<ActionButtonContentProps>) => {
  const label = value.label ?? "";

  return (
    <div className="grid grid-cols-1 gap-y-4 p-1">
      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="variant"
          label="Variant"
          isModified={
            value.variant !== undefined &&
            value.variant !== BUTTON_DEFAULT_VARIANT
          }
          onReset={() => reset("variant")}
        />
        <SegmentedControl<ButtonVariant>
          name="variant"
          value={value.variant ?? BUTTON_DEFAULT_VARIANT}
          onChange={(variant) => update("variant", variant)}
          items={VARIANT_ITEMS}
        />
        <p className="text-xs text-muted-foreground">
          The variant and the Action button&apos;s base box set the starting
          style; a Decoration, Typography or Spacing value overrides it.
        </p>
      </div>

      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="label"
          label="Label"
          isModified={label !== ""}
          onReset={() => reset("label")}
        />
        <TextInput
          name="label"
          value={label}
          onChange={(next) => update("label", next || undefined)}
          placeholder="Button label"
        />
      </div>

      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="icon"
          label="Icon"
          isModified={
            value.icon?.name !== undefined ||
            value.icon?.strokeWidth !== undefined
          }
          onReset={() => reset("icon")}
        />
        <div
          data-action-button-icon-section=""
          className="flex flex-col gap-y-4 rounded bg-muted/60 p-2"
        >
          <div className="flex flex-col gap-y-1">
            <IconView
              state={value.icon}
              onUpdate={(icon) => update("icon", icon)}
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <PropHeader
              name="iconPosition"
              label="Icon position"
              isModified={
                value.iconPosition !== undefined &&
                value.iconPosition !== BUTTON_ICON_DEFAULT_POSITION
              }
              onReset={() => reset("iconPosition")}
            />
            <SegmentedControl<ButtonIconPosition>
              name="iconPosition"
              value={value.iconPosition ?? BUTTON_ICON_DEFAULT_POSITION}
              onChange={(position) => update("iconPosition", position)}
              items={[
                { value: "before", title: "Before" },
                { value: "after", title: "After" },
              ]}
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <PropHeader
              name="iconSpacing"
              label="Icon spacing"
              isModified={value.iconSpacing !== undefined}
              onReset={() => reset("iconSpacing")}
            />
            <ValueUnitInput
              name="iconSpacing"
              value={value.iconSpacing ?? ""}
              onChange={(spacing) =>
                spacing ? update("iconSpacing", spacing) : reset("iconSpacing")
              }
              placeholder={BUTTON_ICON_DEFAULT_SPACING}
              defaultUnit="em"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
