"use client";

import "client-only";

import { useEffect, useRef, useState } from "react";

import {
  groupPickerSources,
} from "@/shared/lib/dynamic-picker";
import type {
  DynamicPickerSource,
} from "@/shared/lib/dynamic-picker";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/command";

/**
 * The picker's popover body: search plus the sources compatible with one field
 * kind, grouped by context (Post / Product / Category / Site), each row
 * previewing the source's value against the sample entity.
 *
 * The same component backs both triggers (the in-field/canvas button and the
 * `{{` typeahead), so the list, grouping, previews and search cannot drift.
 */
export function DynamicSourceCommand({
  sources,
  onPick,
  initialQuery = "",
  autoFocus = true,
}: {
  sources: readonly DynamicPickerSource[];
  onPick: (sourceKey: string) => void;
  initialQuery?: string;
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const normalizedQuery = query.trim().toLowerCase();
  const filteredSources = normalizedQuery
    ? sources.filter((source) =>
        `${source.label} ${source.key} ${source.preview}`
          .toLowerCase()
          .includes(normalizedQuery),
      )
    : [...sources];
  const groups = groupPickerSources(filteredSources);

  useEffect(() => {
    if (!autoFocus) return;
    inputRef.current?.focus();
  }, [autoFocus]);

  return (
    <Command className="w-full" shouldFilter={false}>
      <CommandInput
        ref={inputRef}
        value={query}
        onValueChange={setQuery}
        placeholder="Search dynamic values…"
        aria-label="Search dynamic values"
      />
      <div
        onMouseDown={(event) => {
          // Keep the caret in the field / editor while picking a row.
          if ((event.target as Element).closest("[cmdk-item]")) {
            event.preventDefault();
          }
        }}
      >
        <CommandList>
          <CommandEmpty>No matching source.</CommandEmpty>
          {groups.map(({ group, sources: groupSources }) => (
            <CommandGroup key={group} heading={group}>
              {groupSources.map((source) => (
                <CommandItem
                  key={source.key}
                  value={`${source.label} ${source.key} ${source.preview}`}
                  onSelect={() => onPick(source.key)}
                  className="gap-2"
                >
                  {source.category === "image" ? (
                    <SourceImagePreview source={source} />
                  ) : null}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-xs font-medium">
                      {source.label}
                    </span>
                    <span
                      className={cn(
                        "truncate text-[11px] text-muted-foreground",
                        !source.preview && "italic",
                      )}
                    >
                      {source.preview || "No value on this sample"}
                    </span>
                  </div>
                  <Badge variant="secondary" className="shrink-0">
                    {source.group}
                  </Badge>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </div>
    </Command>
  );
}

function SourceImagePreview({ source }: { source: DynamicPickerSource }) {
  if (!source.preview) {
    return (
      <span
        aria-hidden="true"
        className="size-8 shrink-0 rounded border bg-muted"
      />
    );
  }

  return (
    // Source previews are validated image addresses from the registry; a plain
    // img avoids the Next image loader needing a fixed size per row.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={source.preview}
      alt=""
      className="size-8 shrink-0 rounded border object-cover"
    />
  );
}
