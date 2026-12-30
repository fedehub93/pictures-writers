import { TypeIcon } from "lucide-react";

import type { Breakpoint } from "@/puck/utils/breakpoints";
import { createStyleBaseField } from "@/puck/utils/style-base-field";
import { createStyleStateGroupField } from "@/puck/utils/style-state-group-field";

import { TypographyView } from "./ui/view/typography-view";
import { resolveLineHeightAt } from "./line-height";
import type { AlignType, TextTransform } from "./types";

export interface TypographyProps {
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string;
  letterSpacing?: string;
  lineHeight?: string;
  textAlign?: AlignType;
  textTransform?: TextTransform;
  color?: string;
}

const defaultTypography: Record<Breakpoint, TypographyProps> = {
  desktop: {},
  tablet: {},
  mobile: {},
};

/**
 * Shared Typography field, stored under `styles.base.typography`, with
 * Normal/Hover controls whose sparse overrides live under
 * `styles.states.hover.typography`.
 */
export const typographyGroupField =
  createStyleStateGroupField<TypographyProps>({
    label: "Typography",
    icon: <TypeIcon className="size-4 text-muted-foreground" />,
    groupKey: "typography",
    defaultValues: defaultTypography,
    renderView: (props, context) => {
      const baseLineHeight = resolveLineHeightAt(
        context.baseValues,
        context.viewportKey,
      );
      const resolvedLineHeight =
        context.activeState === "base"
          ? baseLineHeight
          : (resolveLineHeightAt(context.stateValues, context.viewportKey, {
              paired: false,
            }) ?? baseLineHeight);

      return (
        <TypographyView {...props} resolvedLineHeight={resolvedLineHeight} />
      );
    },
  });

/** Shared Typography field, stored under `styles.base.typography`. */
export const TypographyField = createStyleBaseField([
  { key: "typography", field: typographyGroupField },
]);
