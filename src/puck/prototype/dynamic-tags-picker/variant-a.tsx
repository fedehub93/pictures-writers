"use client";
import "client-only";

/**
 * PROTOTYPE — throwaway, branch `prototype/dynamic-tags-picker`, never merged.
 *
 * VARIANT A — "In-field trigger + popover" (the Elementor shape).
 *
 * Every compatible field carries a small dynamic button inside its control.
 * The button opens a popover anchored to the field listing only the sources
 * compatible with that field, grouped by context (Post / Site), each row
 * previewing its value against the sample entity. Text fields insert a token
 * at the caret; whole-value fields swap to the source and render a chip.
 * On the canvas, the dynamic button joins the inline toolbar.
 */

import { useState, type ReactNode } from "react";

import { Bold, Braces, Italic, Link2, Palette, Underline } from "lucide-react";

import { Button } from "@/shared/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/command";
import { Input } from "@/shared/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { cn } from "@/shared/lib/utils";

import { PANEL_CONTROL } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";

import { FieldGroup, HeadingSlotProps, ResolvedLine, SourceGroupBadge, groupedByKind, useTokenInsert } from "./parts";
import {
  MOCK_MEDIA,
  MOCK_PAGES,
  type SampleEntity,
  type SourceKind,
  sourceByKey,
  sourceSample,
} from "./sources";
import type { ImageValue, LinkValue, ProtoDoc } from "./doc";

interface VariantProps {
  doc: ProtoDoc;
  setDoc: (updater: (doc: ProtoDoc) => ProtoDoc) => void;
  entity: SampleEntity;
}

/* ------------------------------------------------------------------ picker */

/** The popover body: search + compatible sources grouped by context. */
function SourceCommand({
  kind,
  entity,
  onPick,
}: {
  kind: SourceKind;
  entity: SampleEntity;
  onPick: (key: string) => void;
}) {
  const groups = groupedByKind(kind);

  return (
    <Command className="w-64">
      <CommandInput placeholder="Search dynamic values…" />
      {/* mousedown is prevented on the rows so opening the picker from the
          canvas never steals the caret from the contenteditable. */}
      <div onMouseDown={(event) => event.preventDefault()}>
        <CommandList>
          <CommandEmpty>No matching source.</CommandEmpty>
          {groups.map(({ group, sources }) => (
            <CommandGroup key={group} heading={group}>
              {sources.map((source) => (
                <CommandItem
                  key={source.key}
                  value={`${source.label} ${source.key} ${source.hint}`}
                  onSelect={() => onPick(source.key)}
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-xs font-medium">{source.label}</span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {sourceSample(source.key, entity)}
                    </span>
                  </div>
                  <SourceGroupBadge group={source.group} />
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </div>
    </Command>
  );
}

/** The small in-field dynamic trigger. */
function DynTrigger({ active = false }: { active?: boolean }) {
  return (
    <span
      className={cn(
        "flex size-5 items-center justify-center rounded transition-colors",
        active ? "bg-purple-100 text-purple-700" : "text-muted-foreground hover:bg-accent",
      )}
      title="Dynamic value"
    >
      <Braces className="size-3.5" strokeWidth={2.5} />
    </span>
  );
}

function PickerButton({
  kind,
  entity,
  onPick,
  children,
  className,
  active,
}: {
  kind: SourceKind;
  entity: SampleEntity;
  onPick: (key: string) => void;
  children: ReactNode;
  className?: string;
  active?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <SourceCommand
          kind={kind}
          entity={entity}
          onPick={(key) => {
            onPick(key);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

/* ------------------------------------------------------------ text fields */

export function TextFieldA({
  name,
  label,
  value,
  onChange,
  entity,
  placeholder,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  entity: SampleEntity;
  placeholder?: string;
}) {
  const { inputRef, captureCaret, insert } = useTokenInsert(value, onChange);
  const [open, setOpen] = useState(false);
  const active = value.includes("{{");

  return (
    <div className="flex flex-col gap-y-1">
      <PropHeader
        name={name}
        label={label}
        isModified={Boolean(value)}
        onReset={() => onChange("")}
      />
      <div className="relative">
        <Input
          id={name}
          ref={inputRef}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onFocus={captureCaret}
          onSelect={captureCaret}
          onKeyUp={captureCaret}
          onClick={captureCaret}
          className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill, "pr-7")}
          autoComplete="off"
        />
        <Popover
          open={open}
          onOpenChange={(next) => {
            if (next) captureCaret();
            setOpen(next);
          }}
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Dynamic value for ${label}`}
              className="absolute right-1 top-1/2 -translate-y-1/2"
            >
              <DynTrigger active={active || open} />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0" onOpenAutoFocus={(e) => e.preventDefault()}>
            <SourceCommand
              kind="text"
              entity={entity}
              onPick={(key) => {
                insert(`{{ ${key} }}`);
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>
      </div>
      <ResolvedLine raw={value} entity={entity} />
    </div>
  );
}

/* --------------------------------------------------------- image & link */

function ImageWell({ src, alt, overlay }: { src?: string; alt: string; overlay?: ReactNode }) {
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-md border bg-muted">
      {src ? (
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
          No image selected
        </div>
      )}
      {overlay}
    </div>
  );
}

function DynamicOverlay({ label }: { label: string }) {
  return (
    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-purple-600/90 px-1.5 py-0.5 text-[10px] font-medium text-white">
      <Braces className="size-3" /> Dynamic · {label}
    </span>
  );
}

export function ImageFieldA({ doc, setDoc, entity }: VariantProps) {
  const value = doc.image;
  const isDynamic = value.kind === "dynamic";
  const source = isDynamic ? sourceByKey(value.source) : undefined;
  const resolvedSrc = isDynamic ? sourceSample(value.source, entity) : value.src;

  return (
    <FieldGroup label="Image" defaultOpen>
      {isDynamic ? (
        <div className="flex flex-col gap-y-2 p-1">
          <PropHeader
            name="image-dynamic"
            label="Image"
            isModified
            onReset={() => setDoc((d) => ({ ...d, image: { kind: "static" } }))}
          />
          <ImageWell src={resolvedSrc} alt={doc.imageAlt} overlay={<DynamicOverlay label={source?.label ?? value.source} />} />
          <div className="flex flex-wrap gap-2">
            <PickerButton
              kind="image"
              entity={entity}
              onPick={(key) => setDoc((d) => ({ ...d, image: { kind: "dynamic", source: key } }))}
            >
              <Button type="button" variant="outline" className={PANEL_CONTROL.box}>
                Change source
              </Button>
            </PickerButton>
            <Button
              type="button"
              variant="ghost"
              className={PANEL_CONTROL.box}
              onClick={() => setDoc((d) => ({ ...d, image: { kind: "static" } }))}
            >
              Use custom image
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-y-2 p-1">
          <PropHeader
            name="image-static"
            label="Image"
            isModified={Boolean(value.src)}
            onReset={() => setDoc((d) => ({ ...d, image: { kind: "static" } }))}
          />
          <ImageWell src={value.src} alt={doc.imageAlt} />
          <div className="flex flex-wrap gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" className={PANEL_CONTROL.box}>
                  {value.src ? "Change image" : "Choose from Media"}
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-56 p-2">
                <p className="mb-2 text-xs font-medium">Media library (mock)</p>
                <div className="grid grid-cols-3 gap-2">
                  {MOCK_MEDIA.map((media) => (
                    <button
                      key={media.title}
                      type="button"
                      title={media.title}
                      className="overflow-hidden rounded border hover:ring-2 hover:ring-purple-400"
                      onClick={() => setDoc((d) => ({ ...d, image: { kind: "static", src: media.src } }))}
                    >
                      <img src={media.src} alt={media.title} className="aspect-video w-full object-cover" />
                    </button>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            <PickerButton
              kind="image"
              entity={entity}
              onPick={(key) => setDoc((d) => ({ ...d, image: { kind: "dynamic", source: key } }))}
            >
              <Button type="button" variant="outline" className={cn(PANEL_CONTROL.box, "gap-1")}>
                <Braces className="size-3.5" /> Dynamic
              </Button>
            </PickerButton>
          </div>
        </div>
      )}
      <div className="mt-2 p-1">
        <TextFieldA
          name="image-alt"
          label="Alt text"
          value={doc.imageAlt}
          onChange={(alt) => setDoc((d) => ({ ...d, imageAlt: alt }))}
          entity={entity}
          placeholder="Describe the image"
        />
      </div>
    </FieldGroup>
  );
}

export function LinkFieldA({ doc, setDoc, entity }: VariantProps) {
  const value = doc.buttonLink;
  const isDynamic = value.kind === "dynamic";
  const source = isDynamic ? sourceByKey(value.source) : undefined;

  return (
    <FieldGroup label="Link" defaultOpen>
      <div className="flex flex-col gap-y-3 p-1">
        {isDynamic ? (
          <div className="flex flex-col gap-y-1">
            <PropHeader
              name="link-dynamic"
              label="Destination"
              isModified
              onReset={() => setDoc((d) => ({ ...d, buttonLink: { kind: "static", smartType: "external", url: "" } }))}
            />
            <div className="flex gap-1">
              <div className="flex h-8 min-w-0 flex-1 items-center gap-1 rounded-md border bg-purple-50 px-2 text-xs text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                <Braces className="size-3.5 shrink-0" />
                <span className="truncate font-medium">{source?.label ?? value.source}</span>
                <span className="truncate text-[10px] text-muted-foreground">
                  {sourceSample(value.source, entity)}
                </span>
              </div>
              <PickerButton
                kind="url"
                entity={entity}
                onPick={(key) => setDoc((d) => ({ ...d, buttonLink: { kind: "dynamic", source: key } }))}
              >
                <Button type="button" variant="outline" className={PANEL_CONTROL.box} aria-label="Change source">
                  <Braces className="size-3.5" />
                </Button>
              </PickerButton>
              <Button
                type="button"
                variant="ghost"
                className={PANEL_CONTROL.box}
                onClick={() =>
                  setDoc((d) => ({ ...d, buttonLink: { kind: "static", smartType: "external", url: "" } }))
                }
                aria-label="Back to static link"
              >
                ✕
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-y-1">
              <PropHeader
                name="link-type"
                label="Link type"
                isModified={value.smartType !== "external"}
                onReset={() =>
                  setDoc((d) => ({ ...d, buttonLink: { kind: "static", smartType: "external", url: "" } }))
                }
              />
              <Select
                value={value.smartType}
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
                <SelectTrigger size="sm" id="link-type" className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="external">External</SelectItem>
                  <SelectItem value="page">Page</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {value.smartType === "external" ? (
              <div className="flex flex-col gap-y-1">
                <PropHeader
                  name="link-url"
                  label="URL"
                  isModified={Boolean(value.url)}
                  onReset={() =>
                    setDoc((d) => ({ ...d, buttonLink: { ...d.buttonLink, kind: "static", url: "" } as LinkValue }))
                  }
                />
                <div className="relative">
                  <Input
                    id="link-url"
                    value={value.url ?? ""}
                    placeholder="https://example.com/"
                    onChange={(e) =>
                      setDoc((d) => ({
                        ...d,
                        buttonLink: { kind: "static", smartType: "external", url: e.target.value },
                      }))
                    }
                    className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill, "pr-7")}
                  />
                  <div className="absolute right-1 top-1/2 -translate-y-1/2">
                    <PickerButton
                      kind="url"
                      entity={entity}
                      onPick={(key) => setDoc((d) => ({ ...d, buttonLink: { kind: "dynamic", source: key } }))}
                    >
                      <button type="button" aria-label="Dynamic link target">
                        <DynTrigger />
                      </button>
                    </PickerButton>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-y-1">
                <PropHeader
                  name="link-page"
                  label="Destination"
                  isModified={Boolean(value.pageId)}
                  onReset={() => setDoc((d) => ({ ...d, buttonLink: { ...d.buttonLink, pageId: undefined } as LinkValue }))}
                />
                <div className="flex gap-1">
                  <Select
                    value={value.pageId ?? ""}
                    onValueChange={(pageId) => setDoc((d) => ({ ...d, buttonLink: { ...d.buttonLink, pageId } as LinkValue }))}
                  >
                    <SelectTrigger
                      size="sm"
                      id="link-page"
                      className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill, "w-full min-w-0")}
                    >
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
                  <PickerButton
                    kind="url"
                    entity={entity}
                    onPick={(key) => setDoc((d) => ({ ...d, buttonLink: { kind: "dynamic", source: key } }))}
                  >
                    <Button type="button" variant="outline" className={cn(PANEL_CONTROL.box, "px-2")} aria-label="Dynamic link target">
                      <Braces className="size-3.5" />
                    </Button>
                  </PickerButton>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </FieldGroup>
  );
}

/* -------------------------------------------------------------- the panel */

export function VariantAPanel({ doc, setDoc, entity }: VariantProps) {
  return (
    <div className="flex flex-col">
      <FieldGroup label="Heading" defaultOpen>
        <p className="p-1 text-[11px] leading-4 text-muted-foreground">
          The content is authored on the canvas: select the heading there and use the{" "}
          <Braces className="inline size-3 text-purple-600" /> button in the inline toolbar.
        </p>
        <div className="px-1">
          <ResolvedLine raw={doc.heading} entity={entity} />
        </div>
      </FieldGroup>
      <ImageFieldA doc={doc} setDoc={setDoc} entity={entity} />
      <FieldGroup label="Button" defaultOpen>
        <div className="flex flex-col gap-y-3 p-1">
          <TextFieldA
            name="button-label"
            label="Label"
            value={doc.buttonLabel}
            onChange={(label) => setDoc((d) => ({ ...d, buttonLabel: label }))}
            entity={entity}
            placeholder="Button text"
          />
        </div>
      </FieldGroup>
      <LinkFieldA doc={doc} setDoc={setDoc} entity={entity} />
    </div>
  );
}

/* ---------------------------------------------------------- canvas toolbar */

/** Variant A on the canvas: the dynamic button joins the inline toolbar. */
export function VariantAHeadingBar({ entity, insertToken }: HeadingSlotProps) {
  const [open, setOpen] = useState(false);
  const decorative = [
    { icon: Bold, title: "Bold" },
    { icon: Italic, title: "Italic" },
    { icon: Underline, title: "Underline" },
    { icon: Link2, title: "Add link" },
    { icon: Palette, title: "Text color" },
  ];

  return (
    <div className="absolute -top-9 left-0 z-10 flex items-center gap-px rounded-md border bg-background p-0.5 shadow-md">
      {decorative.map(({ icon: Icon, title }) => (
        <button
          key={title}
          type="button"
          title={title}
          onMouseDown={(event) => event.preventDefault()}
          className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-accent"
        >
          <Icon className="size-3.5" />
        </button>
      ))}
      <span className="mx-1 h-4 w-px bg-border" />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            title="Dynamic value"
            onMouseDown={(event) => event.preventDefault()}
            className={cn(
              "flex size-6 items-center justify-center rounded",
              open ? "bg-purple-100 text-purple-700" : "text-purple-600 hover:bg-purple-50",
            )}
          >
            <Braces className="size-3.5" strokeWidth={2.5} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0" onOpenAutoFocus={(event) => event.preventDefault()}>
          <SourceCommand
            kind="text"
            entity={entity}
            onPick={(key) => {
              insertToken(`{{ ${key} }}`);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
