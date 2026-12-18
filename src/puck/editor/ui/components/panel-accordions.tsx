"use client";
import "client-only";

import type { ReactNode } from "react";
import { createUsePuck } from "@puckeditor/core";

import { AccordionCoordinator } from "@/puck/utils/accordion-coordinator";

const usePuck = createUsePuck();

/**
 * Gives the properties panel one accordion coordinator per selected item, so
 * the panel-wide exclusivity resets when another block or the document root is
 * selected.
 */
export function PanelAccordions({ children }: { children: ReactNode }) {
  const panelKey = usePuck((state) => {
    const selected = state.selectedItem;
    const id = selected?.props?.id;

    return `${selected?.type ?? "root"}:${
      typeof id === "string" ? id : "root"
    }`;
  });

  return (
    <AccordionCoordinator panelKey={panelKey}>{children}</AccordionCoordinator>
  );
}
