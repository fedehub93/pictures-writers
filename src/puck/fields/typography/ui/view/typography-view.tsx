import {
  AlignCenterIcon,
  AlignJustifyIcon,
  AlignLeftIcon,
  AlignRightIcon,
  LucideIcon,
} from "lucide-react";

import { PanelSelectTrigger } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";
import { ValueUnitInput } from "@/puck/components/value-unit-input";
import { ValueColorInput } from "@/puck/components/value-color-input";
import { SelectField } from "@/puck/components/select-input";
import { SegmentedControl } from "@/puck/components/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/shared/ui/select";

import type { TypographyProps } from "../../index";

import { isTextTransform, type AlignType, type TextTransform } from "../../types";
import { FONT_SIZE_PRESETS, LINE_HEIGHT_PRESETS } from "../../presets";
import {
  getLocalLineHeightResolution,
  getPairedLineHeight,
  type LineHeightResolution,
} from "../../line-height";

const weightOptions = ["300", "400", "500", "600", "700", "800"];

const alignments: {
  value: AlignType;
  icon: LucideIcon;
  title: string;
}[] = [
  { value: "left", icon: AlignLeftIcon, title: "Left" },
  { value: "center", icon: AlignCenterIcon, title: "Center" },
  { value: "right", icon: AlignRightIcon, title: "Right" },
  { value: "justify", icon: AlignJustifyIcon, title: "Justify" },
];

const NONE_TRANSFORM = "none";

const textTransformOptions: {
  value: TextTransform | typeof NONE_TRANSFORM;
  label: string;
}[] = [
  { value: NONE_TRANSFORM, label: "None" },
  { value: "uppercase", label: "UPPERCASE" },
  { value: "lowercase", label: "lowercase" },
  { value: "capitalize", label: "capitalize" },
];

interface TypographyViewProps {
  currentValues: Partial<TypographyProps>;
  renderValues: TypographyProps;
  resolvedLineHeight?: LineHeightResolution;
  resetProp: (key: keyof TypographyProps) => void;
  onUpdate: (values: Partial<TypographyProps>) => void;
}

export const TypographyView = ({
  currentValues,
  renderValues,
  resolvedLineHeight,
  resetProp,
  onUpdate,
}: TypographyViewProps) => {
  const localLineHeight = getLocalLineHeightResolution(currentValues);
  const inheritedLineHeight = renderValues.lineHeight?.trim();
  const fallbackPaired = getPairedLineHeight(renderValues.fontSize);
  const fallbackLineHeight =
    localLineHeight ??
    (inheritedLineHeight
      ? { value: inheritedLineHeight, source: "override" as const }
      : fallbackPaired
        ? { value: fallbackPaired, source: "paired" as const }
        : undefined);
  const lineHeight = resolvedLineHeight ?? fallbackLineHeight;
  const lineHeightValue = lineHeight?.source === "override" ? lineHeight.value : "";
  const lineHeightPlaceholder =
    lineHeight?.source === "paired" ? `default (${lineHeight.value})` : "normal";
  const textTransform = isTextTransform(renderValues.textTransform)
    ? renderValues.textTransform
    : NONE_TRANSFORM;

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 p-1">
      {/* --- FONT FAMILY --- */}
      <div className="col-span-2">
        <SelectField
          key="fontFamily"
          name="fontFamily"
          label="Font family"
          placeholder="inherit"
          options={["inherit"]}
          currentValues={currentValues}
          renderValues={renderValues}
          resetProp={resetProp}
          update={onUpdate}
        />
      </div>

      {/* --- FONT SIZE --- */}
      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="fontSize"
          label="Font size"
          isModified={currentValues.fontSize !== undefined}
          onReset={() => resetProp("fontSize")}
        />
        <ValueUnitInput
          name="fontSize"
          value={renderValues.fontSize ?? ""}
          onChange={(newVal) => onUpdate({ fontSize: newVal ?? undefined })}
          placeholder="16"
          presets={FONT_SIZE_PRESETS}
        />
      </div>

      {/* --- LINE HEIGHT --- */}
      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="lineHeight"
          label="Line height"
          isModified={currentValues.lineHeight !== undefined}
          onReset={() => resetProp("lineHeight")}
        />
        <ValueUnitInput
          name="lineHeight"
          value={lineHeightValue}
          onChange={(newVal) => onUpdate({ lineHeight: newVal || undefined })}
          placeholder={lineHeightPlaceholder}
          defaultUnit="-"
          allowedKeywords={["normal"]}
          presets={LINE_HEIGHT_PRESETS}
        />
      </div>

      {/* --- FONT WEIGHT --- */}
      <SelectField
        key="fontWeight"
        name="fontWeight"
        label="Font weight"
        placeholder="normal"
        options={weightOptions}
        currentValues={currentValues}
        renderValues={renderValues}
        resetProp={resetProp}
        update={onUpdate}
      />

      {/* --- LETTER SPACING --- */}
      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="letterSpacing"
          label="Letter spacing"
          isModified={currentValues.letterSpacing !== undefined}
          onReset={() => resetProp("letterSpacing")}
        />
        <ValueUnitInput
          name="letterSpacing"
          value={renderValues.letterSpacing ?? ""}
          onChange={(newVal) =>
            onUpdate({ letterSpacing: newVal ?? undefined })
          }
          placeholder="normal"
          allowedKeywords={["auto", "normal"]}
        />
      </div>

      {/* --- TEXT ALIGN --- */}
      <div className="flex flex-col gap-y-1 col-span-2">
        <PropHeader
          name="textAlign"
          label="Text align"
          isModified={currentValues.textAlign !== undefined}
          onReset={() => resetProp("textAlign")}
        />
        <SegmentedControl
          name="textAlign"
          value={renderValues.textAlign ?? "left"}
          onChange={(val: AlignType) => onUpdate({ textAlign: val })}
          items={alignments}
        />
      </div>

      {/* --- TEXT TRANSFORM --- */}
      <div className="flex flex-col gap-y-1 col-span-2">
        <PropHeader
          name="textTransform"
          label="Text transform"
          isModified={currentValues.textTransform !== undefined}
          onReset={() => resetProp("textTransform")}
        />
        <Select
          value={textTransform}
          onValueChange={(val) =>
            onUpdate({
              textTransform: isTextTransform(val) ? val : undefined,
            })
          }
        >
          <PanelSelectTrigger id="textTransform" className="w-full">
            <SelectValue />
          </PanelSelectTrigger>
          <SelectContent>
            {textTransformOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* --- COLOR */}
      <div
        key={`container-text-color`}
        className="flex flex-col gap-y-1 col-span-2"
      >
        <PropHeader
          key={`prop-text-color`}
          name="color"
          label="Color"
          isModified={currentValues.color !== undefined}
          onReset={() => resetProp("color")}
        />
        <ValueColorInput
          name="color"
          placeholder="currentColor"
          value={renderValues.color ?? ""}
          onChange={(newVal) => onUpdate({ color: newVal || undefined })}
        />
      </div>
    </div>
  );
};
