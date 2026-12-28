"use client";
import "client-only";

/**
 * PROTOTYPE — throwaway, branch `prototype/dynamic-tags-picker`, never merged.
 *
 * VARIANT B — "Dual-mode field + inline source list" (the Shopify shape).
 *
 * Whole-value fields (image, link target) declare their mode in the field
 * header — [Custom | Dynamic] — and the dynamic mode is the field itself
 * turned into a source list: radio rows grouped by context, with the sample
 * value and the selected row visible. No overlay anywhere: everything expands
 * inline. Composable text fields keep a single mode (they mix), with a
 * "+ Dynamic value" expander under the control.
 */

import { useState } from "react";

import { Check, Plus } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { SegmentedControl } from "@/puck/components/segmented-control";
import { PropHeader } from "@/puck/components/prop-header";
import { cn } from "@/shared/lib/utils";
import { PANEL_CONTROL } from "@/puck/components/panel-control";

import { FieldGroup, HeadingSlotProps, ResolvedLine, groupedByKind, useTokenInsert } from "./parts";
import {
  MOCK_MEDIA,
  MOCK_PAGES,
  type SampleEntity,
  type SourceKind,
  sourceSample,
} from "./sources";
import type { LinkValue, ProtoDoc } from "./doc";
import { TextFieldA } from "./variant-a";

interface VariantProps {
  doc: ProtoDoc;
  setDoc: (updater: (doc: ProtoDoc) => ProtoDoc) => void;
  entity: SampleEntity;
}

/* ------------------------------------------------------------ source list */

/** The field body in dynamic mode: every compatible source, always visible. */
function SourceRows({
  kind,
  entity,
  selectedKey,
  onPick,
}: {
  kind: SourceKind;
  entity: SampleEntity;
  selectedKey?: string;
  onPick: (key: string) => void;
}) {
  const groups = groupedByKind(kind);

  return (
    <div className="flex flex-col gap-y-2 rounded-md border bg-muted/40 p-2">
      {groups.map(({ group, sources }) => (
        <div key={group} className="flex flex-col gap-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{group}</p>
          {sources.map((source) => {
            const selected = source.key === selectedKey;
            return (
              <button
                key={source.key}
                type="button"
                onClick={() => onPick(source.key)}
                className={cn(
                  "flex items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-colors",
                  selected ? "border-purple-400 bg-purple-50 dark:bg-purple-950" : "border-transparent hover:bg-accent",
                )}
              >
                {source.kind === "image" && (
                  <img src={sourceSample(source.key, entity)} alt="" className="h-6 w-10 shrink-0 rounded-sm object-cover" />
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-xs font-medium">{source.label}</span>
                  <span className="truncate text-[11px] text-muted-foreground">{source.hint}</span>
                </span>
                <span className="max-w-[40%] truncate text-[11px] text-muted-foreground">
                  {sourceSample(source.key, entity)}
                </span>
                {selected && <Check className="size-3.5 shrink-0 text-purple-600" />}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** The header's mode switch for whole-value fields. */
function ModeToggle({
  value,
  onChange,
}: {
  value: "static" | "dynamic";
  onChange: (next: "static" | "dynamic") => void;
}) {
  return (
    <div className="flex h-5 items-center">
      <SegmentedControl
        name="mode"
        value={value}
        onChange={onChange}
        items={[
          { value: "static", title: "Custom" },
          { value: "dynamic", title: "Dynamic" },
        ]}
      />
    </div>
  );
}

/* ------------------------------------------------------------ text fields */

function TextFieldB({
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
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="flex flex-col gap-y-1">
      <PropHeader name={name} label={label} isModified={Boolean(value)} onReset={() => onChange("")} />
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
        className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill)}
        autoComplete="off"
      />
      {expanded ? (
        <div className="flex flex-col gap-y-1">
          <SourceRows
            kind="text"
            entity={entity}
            onPick={(key) => {
              insert(`{{ ${key} }}`);
              setExpanded(false);
            }}
          />
          <Button type="button" variant="ghost" size="sm" className="h-6 self-start px-2 text-[11px]" onClick={() => setExpanded(false)}>
            Close
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            captureCaret();
            setExpanded(true);
          }}
          className="flex items-center gap-1 self-start rounded px-1 text-[11px] text-purple-600 hover:bg-purple-50"
        >
          <Plus className="size-3" /> Dynamic value
        </button>
      )}
      <ResolvedLine raw={value} entity={entity} />
    </div>
  );
}

/* --------------------------------------------------------- image & link */

export function ImageFieldB({ doc, setDoc, entity }: VariantProps) {
  const value = doc.image;
  const [mediaOpen, setMediaOpen] = useState(false);

  return (
    <FieldGroup label="Image" defaultOpen>
      <div className="flex flex-col gap-y-2 p-1">
        <div className="flex items-center justify-between gap-x-2">
          <span className="text-xs font-medium text-primary">Image</span>
          <ModeToggle
            value={value.kind}
            onChange={(mode) =>
              setDoc((d) => ({
                ...d,
                image: mode === "dynamic" ? { kind: "dynamic", source: "post.cover" } : { kind: "static", src: d.image.kind === "static" ? d.image.src : undefined },
              }))
            }
          />
        </div>

        {value.kind === "static" ? (
          <>
            <div className="relative aspect-video w-full overflow-hidden rounded-md border bg-muted">
              {value.src ? (
                <img src={value.src} alt={doc.imageAlt} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">No image selected</div>
              )}
            </div>
            {mediaOpen ? (
              <div className="flex flex-col gap-y-1">
                <div className="grid grid-cols-3 gap-2 rounded-md border bg-muted/40 p-2">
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
                <Button type="button" variant="ghost" size="sm" className="h-6 self-start px-2 text-[11px]" onClick={() => setMediaOpen(false)}>
                  Close
                </Button>
              </div>
            ) : (
              <Button type="button" className={PANEL_CONTROL.box} onClick={() => setMediaOpen(true)}>
                {value.src ? "Change image" : "Choose from Media"}
              </Button>
            )}
          </>
        ) : (
          <>
            <SourceRows
              kind="image"
              entity={entity}
              selectedKey={value.source}
              onPick={(key) => setDoc((d) => ({ ...d, image: { kind: "dynamic", source: key } }))}
            />
            <p className="text-[11px] text-muted-foreground">
              <span className="text-purple-600">→</span>{" "}
              <img src={sourceSample(value.source, entity)} alt="" className="inline-block h-8 w-14 rounded-sm object-cover align-middle" />{" "}
              resolves against the sample entity
            </p>
          </>
        )}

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

export function LinkFieldB({ doc, setDoc, entity }: VariantProps) {
  const value = doc.buttonLink;
  const staticValue = value.kind === "static" ? value : { kind: "static" as const, smartType: "external" as const, url: "" };

  return (
    <FieldGroup label="Link" defaultOpen>
      <div className="flex flex-col gap-y-2 p-1">
        <div className="flex items-center justify-between gap-x-2">
          <span className="text-xs font-medium text-primary">Destination</span>
          <ModeToggle
            value={value.kind}
            onChange={(mode) =>
              setDoc((d) => ({
                ...d,
                buttonLink:
                  mode === "dynamic"
                    ? { kind: "dynamic", source: "post.url" }
                    : { kind: "static", smartType: "external", url: "" },
              }))
            }
          />
        </div>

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
              <SelectTrigger size="sm" id="link-type-b" className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill, "w-full")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="external">External</SelectItem>
                <SelectItem value="page">Page</SelectItem>
              </SelectContent>
            </Select>
            {staticValue.smartType === "external" ? (
              <Input
                id="link-url-b"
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
                <SelectTrigger size="sm" id="link-page-b" className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill, "w-full")}>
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
          </>
        ) : (
          <>
            <SourceRows
              kind="url"
              entity={entity}
              selectedKey={value.source}
              onPick={(key) => setDoc((d) => ({ ...d, buttonLink: { kind: "dynamic", source: key } }))}
            />
            <p className="text-[11px] text-muted-foreground">
              <span className="text-purple-600">→</span> {sourceSample(value.source, entity)}
            </p>
          </>
        )}
      </div>
    </FieldGroup>
  );
}

/* -------------------------------------------------------------- the panel */

export function VariantBPanel({ doc, setDoc, entity }: VariantProps) {
  return (
    <div className="flex flex-col">
      <FieldGroup label="Heading" defaultOpen>
        <p className="p-1 text-[11px] leading-4 text-muted-foreground">
          The content is authored on the canvas: select the heading there — the{" "}
          <span className="inline-flex items-center gap-0.5 text-purple-600">
            <Plus className="size-3" /> Dynamic
          </span>{" "}
          pill sits at its corner.
        </p>
        <div className="px-1">
          <ResolvedLine raw={doc.heading} entity={entity} />
        </div>
      </FieldGroup>
      <ImageFieldB doc={doc} setDoc={setDoc} entity={entity} />
      <FieldGroup label="Button" defaultOpen>
        <div className="flex flex-col gap-y-3 p-1">
          <TextFieldB
            name="button-label-b"
            label="Label"
            value={doc.buttonLabel}
            onChange={(label) => setDoc((d) => ({ ...d, buttonLabel: label }))}
            entity={entity}
            placeholder="Button text"
          />
        </div>
      </FieldGroup>
      <LinkFieldB doc={doc} setDoc={setDoc} entity={entity} />
    </div>
  );
}

/* ------------------------------------------------------------- canvas bar */

/** Variant B on the canvas: a "+ Dynamic" pill at the block corner; the list expands below. */
export function VariantBHeadingBar({ entity, insertToken }: HeadingSlotProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "absolute -top-3 right-2 z-10 inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-medium shadow-sm",
          open ? "border-purple-400 bg-purple-100 text-purple-700" : "border-border bg-background text-purple-600 hover:bg-purple-50",
        )}
      >
        <Plus className="size-3" /> Dynamic
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-10 mt-2 rounded-md border bg-background p-2 shadow-lg">
          <div className="max-h-56 overflow-y-auto" onMouseDown={(event) => event.preventDefault()}>
            <SourceRows
              kind="text"
              entity={entity}
              onPick={(key) => {
                insertToken(`{{ ${key} }}`);
                setOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
