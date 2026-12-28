"use client";
import "client-only";

/**
 * PROTOTYPE — throwaway, branch `prototype/dynamic-tags-picker`, never merged.
 *
 * The floating variant switcher: arrows cycle the `?variant=` search param so
 * the view is shareable and reload-stable; a second button toggles the live
 * `puckData` JSON panel. Gated out of production builds so a stray merge
 * cannot ship it.
 */

import { useEffect } from "react";

import { ChevronLeft, ChevronRight, FileJson } from "lucide-react";

import { cn } from "@/shared/lib/utils";

export interface SwitcherVariant {
  key: string;
  name: string;
}

export function PrototypeSwitcher({
  variants,
  current,
  onSelect,
  jsonOpen,
  onToggleJson,
}: {
  variants: SwitcherVariant[];
  current: string;
  onSelect: (key: string) => void;
  jsonOpen: boolean;
  onToggleJson: () => void;
}) {
  const index = Math.max(
    0,
    variants.findIndex((variant) => variant.key === current),
  );
  const cycle = (delta: number) =>
    onSelect(variants[(index + delta + variants.length) % variants.length].key);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      cycle(event.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, variants, current]);

  if (process.env.NODE_ENV === "production") return null;

  return (
    <div data-prototype-switcher className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-foreground px-2 py-1.5 text-background shadow-xl">
      <button
        type="button"
        aria-label="Previous variant"
        onClick={() => cycle(-1)}
        className="flex size-6 items-center justify-center rounded-full hover:bg-background/20"
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="min-w-44 text-center text-xs font-semibold">
        {variants[index].key} · {variants[index].name}
      </span>
      <button
        type="button"
        aria-label="Next variant"
        onClick={() => cycle(1)}
        className="flex size-6 items-center justify-center rounded-full hover:bg-background/20"
      >
        <ChevronRight className="size-4" />
      </button>
      <span className="mx-1 h-4 w-px bg-background/30" />
      <button
        type="button"
        aria-pressed={jsonOpen}
        onClick={onToggleJson}
        className={cn(
          "flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium",
          jsonOpen ? "bg-background/20" : "hover:bg-background/20",
        )}
      >
        <FileJson className="size-3.5" /> puckData
      </button>
    </div>
  );
}
