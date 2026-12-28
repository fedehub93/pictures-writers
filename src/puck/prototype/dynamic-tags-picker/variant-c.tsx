"use client";
import "client-only";

/**
 * PROTOTYPE — throwaway, branch `prototype/dynamic-tags-picker`, never merged.
 *
 * VARIANT C — "Keyboard-first: `{{` typeahead + command palette".
 *
 * No per-field buttons. A focused text field hints "type {{"; typing the open
 * braces opens a flat, search-first typeahead under the field, filtered as you
 * type the key, keyboard-navigable. Whole-value fields expose a "Make
 * dynamic…" link and the global Ctrl+K palette: one command surface for every
 * field, showing which field it targets. Fields always display the raw stored
 * value; the resolved preview line is permanent.
 */

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { Braces, CornerDownLeft, Search } from "lucide-react";

import { Button } from "@/shared/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { cn } from "@/shared/lib/utils";
import { PANEL_CONTROL } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";

import { FieldGroup, HeadingSlotProps, ResolvedLine, SourceGroupBadge, groupedByKind } from "./parts";
import {
  MOCK_MEDIA,
  MOCK_PAGES,
  type SampleEntity,
  type SourceKind,
  sourceSample,
  sourcesByKind,
} from "./sources";
import type { LinkValue, ProtoDoc } from "./doc";

interface VariantProps {
  doc: ProtoDoc;
  setDoc: (updater: (doc: ProtoDoc) => ProtoDoc) => void;
  entity: SampleEntity;
}

/* --------------------------------------------------------------- typeahead */

function filterSources(kind: SourceKind, query: string) {
  const q = query.trim().toLowerCase();
  return sourcesByKind(kind).filter(
    (source) => !q || source.key.toLowerCase().includes(q) || source.label.toLowerCase().includes(q),
  );
}

/** The flat, search-first list under a field (or under the canvas block). */
function TypeaheadList({
  query,
  kind,
  entity,
  activeIndex,
  onPick,
}: {
  query: string;
  kind: SourceKind;
  entity: SampleEntity;
  activeIndex: number;
  onPick: (key: string) => void;
}) {
  const matches = filterSources(kind, query);

  if (matches.length === 0) {
    return (
      <div className="absolute left-0 top-full z-20 mt-1 w-full rounded-md border bg-background p-2 text-[11px] text-muted-foreground shadow-lg">
        No source matches “{query}”.
      </div>
    );
  }

  return (
    <div className="absolute left-0 top-full z-20 mt-1 flex max-h-52 w-full flex-col overflow-y-auto rounded-md border bg-background p-1 shadow-lg">
      {matches.map((source, index) => (
        <button
          key={source.key}
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            onPick(source.key);
          }}
          className={cn(
            "flex items-center gap-2 rounded px-2 py-1.5 text-left",
            index === activeIndex && "bg-accent",
          )}
        >
          <span className="text-xs font-medium">{source.label}</span>
          <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
            {source.hint}
          </span>
          <SourceGroupBadge group={source.group} />
        </button>
      ))}
      <p className="px-2 pb-1 pt-1.5 text-[10px] text-muted-foreground">
        <CornerDownLeft className="mr-1 inline size-3" />
        insert · ↑↓ move · Esc close
      </p>
    </div>
  );
}

interface TypeaheadState {
  open: boolean;
  query: string;
  start: number;
  activeIndex: number;
}

/** Detects an unclosed `{{` before the caret and completes tokens into it. */
function useTokenTypeahead(value: string, onChange: (next: string) => void) {
  const [state, setState] = useState<TypeaheadState | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const sync = () => {
    const input = inputRef.current;
    if (!input) return;
    const caret = input.selectionStart ?? value.length;
    const upto = value.slice(0, caret);
    const start = upto.lastIndexOf("{{");
    if (start === -1) {
      setState(null);
      return;
    }
    const fragment = upto.slice(start + 2);
    if (fragment.includes("}}")) {
      setState(null);
      return;
    }
    setState((prev) => ({
      open: true,
      start,
      query: fragment.trim(),
      activeIndex: prev?.query === fragment.trim() ? prev.activeIndex : 0,
    }));
  };

  const pick = (key: string) => {
    if (!state) return;
    const input = inputRef.current;
    const caret = input?.selectionStart ?? value.length;
    const next = value.slice(0, state.start) + `{{ ${key} }} ` + value.slice(caret);
    onChange(next);
    const insertAt = state.start + key.length + 6;
    setState(null);
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(insertAt, insertAt);
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!state?.open) return;
    const matches = filterSources("text", state.query);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setState({ ...state, activeIndex: (state.activeIndex + 1) % Math.max(matches.length, 1) });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setState({ ...state, activeIndex: (state.activeIndex - 1 + matches.length) % Math.max(matches.length, 1) });
    } else if (event.key === "Enter") {
      event.preventDefault();
      const match = matches[state.activeIndex];
      if (match) pick(match.key);
    } else if (event.key === "Escape") {
      setState(null);
    }
  };

  return { inputRef, state, sync, pick, handleKeyDown };
}

/* ------------------------------------------------------------ text fields */

function TextFieldC({
  name,
  label,
  value,
  onChange,
  entity,
  placeholder,
  registerFocus,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  entity: SampleEntity;
  placeholder?: string;
  registerFocus?: () => void;
}) {
  const { inputRef, state, sync, pick, handleKeyDown } = useTokenTypeahead(value, onChange);
  const [focused, setFocused] = useState(false);

  return (
    <div className="relative flex flex-col gap-y-1">
      <PropHeader name={name} label={label} isModified={Boolean(value)} onReset={() => onChange("")} />
      <div className="relative">
        <Input
          id={name}
          ref={inputRef}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            onChange(e.target.value);
            requestAnimationFrame(sync);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            setFocused(true);
            registerFocus?.();
          }}
          onBlur={() => setFocused(false)}
          className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill)}
          autoComplete="off"
        />
        {state?.open && (
          <TypeaheadList
            query={state.query}
            kind="text"
            entity={entity}
            activeIndex={state.activeIndex}
            onPick={pick}
          />
        )}
      </div>
      {focused && !state?.open && (
        <p className="text-[10px] text-muted-foreground">
          Type <code className="rounded bg-muted px-1 font-mono">{"{{"}</code> to insert a dynamic value
        </p>
      )}
      <ResolvedLine raw={value} entity={entity} always />
    </div>
  );
}

/* --------------------------------------------------------------- palette */

interface PaletteTarget {
  label: string;
  kind: SourceKind;
  apply: (key: string) => void;
}

function SourcePalette({
  target,
  entity,
  onClose,
}: {
  target: PaletteTarget;
  entity: SampleEntity;
  onClose: () => void;
}) {
  const groups = groupedByKind(target.kind);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm">
            <Search className="size-4" /> Dynamic values
          </DialogTitle>
          <DialogDescription className="text-xs">
            Insert into: <span className="font-medium text-foreground">{target.label}</span>
          </DialogDescription>
        </DialogHeader>
        <Command>
          <CommandInput placeholder="Search sources…" />
          <CommandList>
            <CommandEmpty>No matching source.</CommandEmpty>
            {groups.map(({ group, sources }) => (
              <CommandGroup key={group} heading={group}>
                {sources.map((source) => (
                  <CommandItem
                    key={source.key}
                    value={`${source.label} ${source.key} ${source.hint}`}
                    onSelect={() => {
                      target.apply(source.key);
                      onClose();
                    }}
                  >
                    <span className="text-xs font-medium">{source.label}</span>
                    <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">{source.hint}</span>
                    <SourceGroupBadge group={source.group} />
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------------------------------- image & link */

function MonoSource({ sourceKey }: { sourceKey: string }) {
  return (
    <div className="flex flex-col gap-y-1">
      <p className="rounded-md border bg-muted/40 px-2 py-1.5 font-mono text-[11px] text-purple-700">
        source: {sourceKey}
      </p>
      <p className="text-[11px] text-muted-foreground">
        <span className="text-purple-600">→</span> resolves against the sample entity
      </p>
    </div>
  );
}

export function VariantCPanel({ doc, setDoc, entity }: VariantProps) {
  const [palette, setPalette] = useState<PaletteTarget | null>(null);
  const [mediaOpen, setMediaOpen] = useState(false);

  const openLabelPalette = () =>
    setPalette({
      label: "Button label",
      kind: "text",
      apply: (key) => setDoc((d) => ({ ...d, buttonLabel: `${d.buttonLabel}{{ ${key} }} ` })),
    });

  const lastFocused = useRef<() => void>(openLabelPalette);

  // Ctrl+K opens the palette for the last focused field (the label by default).
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        lastFocused.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = doc.buttonLink;
  const staticValue =
    value.kind === "static" ? value : { kind: "static" as const, smartType: "external" as const, url: "" };

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between border-b px-2 py-2">
        <p className="text-[10px] text-muted-foreground">
          <kbd className="rounded border bg-muted px-1 font-mono">Ctrl</kbd>
          <kbd className="ml-0.5 rounded border bg-muted px-1 font-mono">K</kbd> opens the palette for the
          focused field
        </p>
      </div>

      <FieldGroup label="Heading" defaultOpen>
        <p className="p-1 text-[11px] leading-4 text-muted-foreground">
          The content is authored on the canvas: select the heading there and type{" "}
          <code className="rounded bg-muted px-1 font-mono">{"{{"}</code>.
        </p>
        <div className="px-1">
          <ResolvedLine raw={doc.heading} entity={entity} always />
        </div>
      </FieldGroup>

      <FieldGroup label="Image" defaultOpen>
        <div className="flex flex-col gap-y-2 p-1">
          <PropHeader name="image-c" label="Image" isModified onReset={() => setDoc((d) => ({ ...d, image: { kind: "static" } }))} />
          {doc.image.kind === "static" ? (
            <>
              <div className="relative aspect-video w-full overflow-hidden rounded-md border bg-muted">
                {doc.image.src ? (
                  <img src={doc.image.src} alt={doc.imageAlt} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    No image selected
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" className={PANEL_CONTROL.box} onClick={() => setMediaOpen(true)}>
                  Choose from Media
                </Button>
                <button
                  type="button"
                  className="flex items-center gap-1 text-[11px] text-purple-600 hover:underline"
                  onClick={() =>
                    setPalette({
                      label: "Image",
                      kind: "image",
                      apply: (key) => setDoc((d) => ({ ...d, image: { kind: "dynamic", source: key } })),
                    })
                  }
                >
                  <Braces className="size-3" /> Make dynamic…
                </button>
              </div>
            </>
          ) : (
            <>
              <MonoSource sourceKey={doc.image.source} />
              <img
                src={sourceSample(doc.image.source, entity)}
                alt=""
                className="h-16 w-28 rounded-sm border object-cover"
              />
              <button
                type="button"
                className="flex items-center gap-1 self-start text-[11px] text-purple-600 hover:underline"
                onClick={() =>
                  setPalette({
                    label: "Image",
                    kind: "image",
                    apply: (key) => setDoc((d) => ({ ...d, image: { kind: "dynamic", source: key } })),
                  })
                }
              >
                <Braces className="size-3" /> Change source…
              </button>
              <Button
                type="button"
                variant="ghost"
                className={cn(PANEL_CONTROL.box, "self-start")}
                onClick={() => setDoc((d) => ({ ...d, image: { kind: "static" } }))}
              >
                Use custom image
              </Button>
            </>
          )}
          <TextFieldC
            name="image-alt-c"
            label="Alt text"
            value={doc.imageAlt}
            onChange={(alt) => setDoc((d) => ({ ...d, imageAlt: alt }))}
            entity={entity}
            placeholder="Describe the image"
          />
        </div>
      </FieldGroup>

      <FieldGroup label="Button" defaultOpen>
        <div className="flex flex-col gap-y-3 p-1">
          <TextFieldC
            name="button-label-c"
            label="Label"
            value={doc.buttonLabel}
            onChange={(label) => setDoc((d) => ({ ...d, buttonLabel: label }))}
            entity={entity}
            placeholder="Button text"
            registerFocus={openLabelPalette}
          />
        </div>
      </FieldGroup>

      <FieldGroup label="Link" defaultOpen>
        <div className="flex flex-col gap-y-2 p-1">
          {value.kind === "static" ? (
            <>
              <Select
                value={staticValue.smartType}
                onValueChange={(next) =>
                  setDoc((d) => ({
                    ...d,
                    buttonLink:
                      next === "page"
                        ? { kind: "static", smartType: "page", pageId: MOCK_PAGES[0].id }
                        : { kind: "static", smartType: "external", url: "" },
                  }))
                }
              >
                <SelectTrigger size="sm" id="link-type-c" className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="external">External</SelectItem>
                  <SelectItem value="page">Page</SelectItem>
                </SelectContent>
              </Select>
              {staticValue.smartType === "external" ? (
                <Input
                  id="link-url-c"
                  value={staticValue.url ?? ""}
                  placeholder="https://example.com/"
                  onChange={(e) => setDoc((d) => ({ ...d, buttonLink: { kind: "static", smartType: "external", url: e.target.value } }))}
                  className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill)}
                />
              ) : (
                <Select
                  value={staticValue.pageId ?? ""}
                  onValueChange={(pageId) => setDoc((d) => ({ ...d, buttonLink: { kind: "static", smartType: "page", pageId } as LinkValue }))}
                >
                  <SelectTrigger size="sm" id="link-page-c" className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill, "w-full")}>
                    <SelectValue placeholder="Select page" />
                  </SelectTrigger>
                  <SelectContent>
                    {MOCK_PAGES.map((page) => (
                      <SelectItem key={page.id} value={page.id}>
                        {page.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <button
                type="button"
                className="flex items-center gap-1 self-start text-[11px] text-purple-600 hover:underline"
                onClick={() =>
                  setPalette({
                    label: "Link destination",
                    kind: "url",
                    apply: (key) => setDoc((d) => ({ ...d, buttonLink: { kind: "dynamic", source: key } })),
                  })
                }
              >
                <Braces className="size-3" /> Make dynamic…
              </button>
            </>
          ) : (
            <>
              <MonoSource sourceKey={value.source} />
              <button
                type="button"
                className="flex items-center gap-1 self-start text-[11px] text-purple-600 hover:underline"
                onClick={() =>
                  setPalette({
                    label: "Link destination",
                    kind: "url",
                    apply: (key) => setDoc((d) => ({ ...d, buttonLink: { kind: "dynamic", source: key } })),
                  })
                }
              >
                <Braces className="size-3" /> Change source…
              </button>
              <Button
                type="button"
                variant="ghost"
                className={cn(PANEL_CONTROL.box, "self-start")}
                onClick={() => setDoc((d) => ({ ...d, buttonLink: { kind: "static", smartType: "external", url: "" } }))}
              >
                Use static link
              </Button>
            </>
          )}
        </div>
      </FieldGroup>

      {mediaOpen && (
        <Dialog open onOpenChange={(open) => !open && setMediaOpen(false)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="text-sm">Media library (mock)</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-3 gap-2">
              {MOCK_MEDIA.map((media) => (
                <button
                  key={media.title}
                  type="button"
                  title={media.title}
                  className="overflow-hidden rounded border hover:ring-2 hover:ring-purple-400"
                  onClick={() => {
                    setDoc((d) => ({ ...d, image: { kind: "static", src: media.src } }));
                    setMediaOpen(false);
                  }}
                >
                  <img src={media.src} alt={media.title} className="aspect-video w-full object-cover" />
                </button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {palette && <SourcePalette target={palette} entity={entity} onClose={() => setPalette(null)} />}
    </div>
  );
}

/* ------------------------------------------------------------- canvas bar */

/**
 * Variant C on the canvas: no buttons — typing `{{` in the heading opens the
 * typeahead below the block. Mouse-driven here; the panel inputs carry the
 * full keyboard navigation.
 */
export function VariantCHeadingBar({ raw, setRaw }: HeadingSlotProps) {
  const start = raw.lastIndexOf("{{");
  const open = start !== -1 && !raw.slice(start + 2).includes("}}");
  const query = open ? raw.slice(start + 2).trim() : "";
  const matches = open ? filterSources("text", query) : [];
  const [activeIndex, setActiveIndex] = useState(0);

  if (!open) return null;

  return (
    <div className="absolute left-0 right-0 top-full z-10 mt-2">
      <div
        className="mx-auto max-w-md rounded-md border bg-background p-1 shadow-lg"
        onMouseDown={(event) => event.preventDefault()}
      >
        {matches.length === 0 ? (
          <p className="p-2 text-[11px] text-muted-foreground">No source matches “{query}”.</p>
        ) : (
          <>
            {matches.map((source, index) => (
              <button
                key={source.key}
                type="button"
                onClick={() =>
                  setRaw((current) => current.slice(0, start) + `{{ ${source.key} }}`)
                }
                className={cn(
                  "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left",
                  index === activeIndex && "bg-accent",
                )}
                onMouseEnter={() => setActiveIndex(index)}
              >
                <span className="text-xs font-medium">{source.label}</span>
                <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">{source.hint}</span>
                <SourceGroupBadge group={source.group} />
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
