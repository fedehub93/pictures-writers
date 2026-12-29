"use client";

import "client-only";

import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select";

import { buildTemplateSampleHref } from "../../lib/template-sample-url";
import type { TemplateSampleOption } from "../types";

/**
 * Builder UI state for the sample entity the canvas previews against. The
 * pick lives in the URL (`?sample=<id>`) and is never written to the template:
 * changing it re-renders the builder page server-side with the picked entity's
 * sources map while Puck keeps the in-progress document.
 */
export const TemplateSampleSelect = ({
  options,
  selectedId,
}: {
  options: readonly TemplateSampleOption[];
  selectedId: string | null;
}) => {
  const pathname = usePathname();
  const router = useRouter();

  if (options.length === 0) {
    return (
      <span className="text-xs text-muted-foreground">
        No published samples yet
      </span>
    );
  }

  const selected = options.find((option) => option.id === selectedId);

  const onChange = (next: string) => {
    router.replace(buildTemplateSampleHref(pathname, next) as Route, {
      scroll: false,
    });
  };

  return (
    <Select value={selected?.id ?? options[0]!.id} onValueChange={onChange}>
      <SelectTrigger
        className="h-8 w-56 text-xs"
        aria-label="Sample entity for the canvas preview"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Sample entity</SelectLabel>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.title}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
};
