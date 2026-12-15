import type { ValueUnitPreset } from "@/puck/components/value-unit-input/types";

export interface FontSizePreset extends ValueUnitPreset {
  /** Unitless leading ratio paired with the exact preset value and unit. */
  lineHeight: string;
}

export const FONT_SIZE_PRESETS: FontSizePreset[] = [
  {
    label: "XS",
    value: "0.75",
    unit: "rem",
    description: "12px",
    lineHeight: "1.333",
  },
  {
    label: "SM",
    value: "0.875",
    unit: "rem",
    description: "14px",
    lineHeight: "1.429",
  },
  {
    label: "BASE",
    value: "1",
    unit: "rem",
    description: "16px",
    lineHeight: "1.5",
  },
  {
    label: "LG",
    value: "1.125",
    unit: "rem",
    description: "18px",
    lineHeight: "1.556",
  },
  {
    label: "XL",
    value: "1.25",
    unit: "rem",
    description: "20px",
    lineHeight: "1.4",
  },
  {
    label: "2XL",
    value: "1.5",
    unit: "rem",
    description: "24px",
    lineHeight: "1.333",
  },
  {
    label: "3XL",
    value: "1.875",
    unit: "rem",
    description: "30px",
    lineHeight: "1.2",
  },
  {
    label: "4XL",
    value: "2.25",
    unit: "rem",
    description: "36px",
    lineHeight: "1.111",
  },
  {
    label: "5XL",
    value: "3",
    unit: "rem",
    description: "48px",
    lineHeight: "1",
  },
  {
    label: "6XL",
    value: "3.75",
    unit: "rem",
    description: "60px",
    lineHeight: "1",
  },
];

export const LINE_HEIGHT_PRESETS: ValueUnitPreset[] = [
  { label: "NONE", value: "1", unit: "-" },
  { label: "TIGHT", value: "1.25", unit: "-" },
  { label: "SNUG", value: "1.375", unit: "-" },
  { label: "NORMAL", value: "1.5", unit: "-" },
  { label: "RELAXED", value: "1.625", unit: "-" },
  { label: "LOOSE", value: "2", unit: "-" },
];
