"use client";

import "client-only";

import type { ReactNode } from "react";
import { useState } from "react";

import { sourcesForCategory } from "@/shared/lib/dynamic-picker";
import type {
  DynamicPickerSource,
} from "@/shared/lib/dynamic-picker";
import type { DynamicSourceCategory } from "@/shared/lib/dynamic-sources";
import { cn } from "@/shared/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/ui/popover";

import { DynamicSourceCommand } from "./source-command";

export type DynamicSourcePopoverProps = {
  /** Which sources the field kind admits. */
  kind: DynamicSourceCategory;
  /** The full page-type catalog; the popover filters it to `kind`. */
  sources: readonly DynamicPickerSource[];
  onPick: (sourceKey: string) => void;
  /** The element that opens the popover (button, hidden anchor, ...). */
  trigger: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  sideOffset?: number;
  /** Controlled open state; omit for the usual trigger/uncontrolled case. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  initialQuery?: string;
  /**
   * Portal host. The rich-text toolbar uses the canvas iframe's body so the
   * panel opens at the same coordinates as its trigger.
   */
  container?: HTMLElement | null;
  /** Mark the panel as part of Puck's rich-text menu so the toolbar stays mounted. */
  richTextMenu?: boolean;
  className?: string;
};

/**
 * One popover, two triggers: the dynamic button inside a compatible field (or
 * on the canvas inline toolbar) and the `{{` typeahead both open this exact
 * component. It lists only the sources compatible with the field kind, grouped
 * by context, with search and sample previews.
 */
export function DynamicSourcePopover({
  kind,
  sources,
  onPick,
  trigger,
  align = "end",
  side = "bottom",
  sideOffset = 4,
  open: controlledOpen,
  onOpenChange,
  initialQuery,
  container,
  richTextMenu = false,
  className,
}: DynamicSourcePopoverProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const compatible = sourcesForCategory(sources, kind);
  const open = controlledOpen ?? uncontrolledOpen;

  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align={align}
        side={side}
        sideOffset={sideOffset}
        container={container ?? undefined}
        data-puck-rte-menu={richTextMenu ? "" : undefined}
        className={cn("w-72 max-w-[calc(100vw-2rem)] p-0", className)}
        onOpenAutoFocus={(event) => {
          // The command's search input takes focus itself, after the portal mounts.
          event.preventDefault();
        }}
      >
        <DynamicSourceCommand
          key={initialQuery ?? ""}
          sources={compatible}
          onPick={(sourceKey) => {
            onPick(sourceKey);
            setOpen(false);
          }}
          initialQuery={initialQuery}
        />
      </PopoverContent>
    </Popover>
  );
}
