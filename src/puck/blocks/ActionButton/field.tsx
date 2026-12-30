"use client";
import "client-only";

import type { Field } from "@puckeditor/core";
import { MousePointerClick } from "lucide-react";

import { withContentField } from "@/puck/utils/with-content-field";

import type { ActionButtonContentProps } from "./types";
import { ActionButtonContentView } from "./content-view";

/** The Action button's visual section (variant, label, icon). */
export const ActionButtonContentField: Field<
  ActionButtonContentProps | undefined
> = withContentField<ActionButtonContentProps>({
  label: "Button",
  icon: <MousePointerClick className="size-4 text-muted-foreground" />,
  render: (props) => <ActionButtonContentView {...props} />,
});
