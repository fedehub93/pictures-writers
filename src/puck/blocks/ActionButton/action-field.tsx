"use client";
import "client-only";

import type { Field } from "@puckeditor/core";
import { MousePointerClick } from "lucide-react";

import {
  DEFAULT_PRODUCT_ACTION_KEY,
  PRODUCT_ACTION_CATALOG,
  getProductActionEntry,
} from "@/modules/shop/products/lib/product-actions";
import { PanelSelectTrigger } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";
import { withAccordionField } from "@/puck/utils/with-accordion-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/shared/ui/select";

/**
 * The Action section: one select over the code-registered action catalog.
 * Unknown stored keys keep the default selected in the panel, while the render
 * treats them as inapplicable rather than guessing a handler.
 */
export const ActionField: Field = withAccordionField(
  "Action",
  <MousePointerClick className="size-4 text-muted-foreground" />,
  ({
    value,
    onChange,
  }: {
    value?: unknown;
    onChange: (value?: string) => void;
  }) => {
    const stored = typeof value === "string" ? value : undefined;
    const entry =
      getProductActionEntry(stored) ??
      getProductActionEntry(DEFAULT_PRODUCT_ACTION_KEY);

    return (
      <div className="flex flex-col gap-y-2 p-1">
        <div className="flex flex-col gap-y-1">
          <PropHeader
            name="action"
            label="Action"
            isModified={
              stored !== undefined && stored !== DEFAULT_PRODUCT_ACTION_KEY
            }
            onReset={() => onChange(undefined)}
          />
          <Select
            value={entry?.key ?? DEFAULT_PRODUCT_ACTION_KEY}
            onValueChange={(next) => onChange(next)}
          >
            <PanelSelectTrigger id="action" className="w-full">
              <SelectValue placeholder="Select an action" />
            </PanelSelectTrigger>
            <SelectContent>
              {PRODUCT_ACTION_CATALOG.map((candidate) => (
                <SelectItem key={candidate.key} value={candidate.key}>
                  {candidate.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {entry ? (
          <p className="text-xs text-muted-foreground">{entry.description}</p>
        ) : null}
      </div>
    );
  },
  true,
);
