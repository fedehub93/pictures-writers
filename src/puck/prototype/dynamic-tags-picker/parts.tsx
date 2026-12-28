"use client";
import "client-only";

/**
 * PROTOTYPE — throwaway, branch `prototype/dynamic-tags-picker`, never merged.
 *
 * Neutral parts every variant reuses: the field group (the panel's accordion
 * grammar), the resolved-preview line with the unrecognized-token warning (the
 * "save-time validation strictness" question rendered in situ), the caret
 * insertion hook, and the raw-token chip.
 */

import { type ReactNode, useRef } from "react";

import { Braces, TriangleAlert } from "lucide-react";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/shared/ui/accordion";
import { cn } from "@/shared/lib/utils";

import {
  type SampleEntity,
  type SourceGroup,
  type SourceKind,
  resolveText,
  sourcesByKind,
  unknownTokensIn,
} from "./sources";

export interface FieldGroupProps {
  label: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** The panel's accordion grammar, as `withAccordionField` renders it. */
export function FieldGroup({ label, icon, defaultOpen = false, children }: FieldGroupProps) {
  const value = label.toLowerCase().replace(/\s+/g, "-");

  return (
    <Accordion type="single" collapsible defaultValue={defaultOpen ? value : ""} className="w-full border-0">
      <AccordionItem value={value} className="border-0">
        <AccordionTrigger
          data-accordion-field={value}
          className="py-0 text-sm font-semibold hover:no-underline"
        >
          <div className="flex flex-1 items-center gap-x-2">
            {icon}
            {label}
          </div>
        </AccordionTrigger>
        <AccordionContent className="pt-4 pb-2">{children}</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export function SourceGroupBadge({ group }: { group: SourceGroup }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded px-1 py-px text-[10px] font-medium",
        group === "Post" ? "bg-purple-100 text-purple-700" : "bg-slate-200 text-slate-600",
      )}
    >
      {group}
    </span>
  );
}

/** The raw occurrence as the editing field and the canvas chip-render show it. */
export function TokenChip({ children }: { children: ReactNode }) {
  return (
    <span className="mx-px inline-flex items-center gap-1 rounded bg-purple-100 px-1.5 py-px font-mono text-[11px] text-purple-700">
      <Braces className="size-3" strokeWidth={2.5} />
      {children}
    </span>
  );
}

/**
 * What the field resolves to against the sample entity, plus — when a token is
 * not in the registry — the open strictness question, rendered where the
 * decision will actually be made. `always` shows the resolved line even for
 * purely static text (variant C, whose fields always display the raw value).
 */
export function ResolvedLine({
  raw,
  entity,
  always = false,
}: {
  raw: string;
  entity: SampleEntity;
  always?: boolean;
}) {
  const unknown = unknownTokensIn(raw);

  if (!raw.includes("{{") && !always) return null;

  return (
    <div className="flex flex-col gap-y-0.5">
      <p className="text-[11px] leading-4 text-muted-foreground">
        <span className="text-purple-600">→</span> {resolveText(raw, entity)}
      </p>
      {unknown.length > 0 && (
        <p className="flex items-start gap-1 text-[11px] leading-4 text-amber-600">
          <TriangleAlert className="mt-px size-3 shrink-0" />
          Unrecognized token{unknown.length > 1 ? "s" : ""} {unknown.map((k) => `{{ ${k} }}`).join(", ")} —
          renders as literal text. Warn on save?
        </p>
      )}
    </div>
  );
}

/**
 * Tracks the caret of one text input so a picker opened from outside the field
 * (a button, a popover) can still insert at the caret, or append when the field
 * was never focused.
 */
export function useTokenInsert(value: string, onChange: (next: string) => void) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const caretRef = useRef<number>(value.length);

  const captureCaret = () => {
    if (inputRef.current) {
      caretRef.current = inputRef.current.selectionStart ?? value.length;
    }
  };

  const insert = (token: string) => {
    const at = caretRef.current;
    onChange(value.slice(0, at) + token + value.slice(at));
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        const pos = at + token.length;
        inputRef.current.setSelectionRange(pos, pos);
      }
    });
  };

  return { inputRef, captureCaret, insert };
}

/**
 * What each variant's canvas heading affordance receives from the shell: the
 * live sample entity, an inserter that drops token text at the canvas caret,
 * and read/replace access to the heading's raw stored text (variant C's
 * typeahead completes into it).
 */
export interface HeadingSlotProps {
  entity: SampleEntity;
  insertToken: (token: string) => void;
  raw: string;
  setRaw: (updater: (raw: string) => string) => void;
}

export const KIND_LABEL: Record<SourceKind, string> = {
  text: "text fields",
  image: "image fields",
  url: "link fields",
};

export function groupedByKind(kind: SourceKind) {
  return (["Post", "Site"] as const).map((group) => ({
    group,
    sources: sourcesByKind(kind).filter((source) => source.group === group),
  }));
}
