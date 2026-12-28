"use client";
import "client-only";

/**
 * PROTOTYPE — throwaway, branch `prototype/dynamic-tags-picker`, never merged.
 *
 * Three variants of the typed dynamic-values picker — A "In-field popover",
 * B "Dual-mode + inline list", C "Typeahead + palette" — on one route,
 * `/admin/prototype/dynamic-tags-picker/`, switched via `?variant=` and the
 * floating bottom bar (←/→ keys too).
 *
 * The shell mimics the Puck editor's columns with the repo's real panel
 * primitives and resolves the canvas against a mock sample post, per ADR-0059.
 * The same mock `puckData` (ADR-0058 shapes) is edited through all three
 * variants, so the storage format shows itself as UI-independent — watch it
 * live in the "puckData" panel of the bottom bar.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import {
  Heading2,
  Image as ImageIcon,
  Minus,
  MousePointerClick,
  Newspaper,
  Search,
  Smile,
  Star,
  Type,
} from "lucide-react";

import { Input } from "@/shared/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { Switch } from "@/shared/ui/switch";

import { HeadingSlotProps, TokenChip } from "./parts";
import { SAMPLE_POSTS, type SampleEntity, resolveText, sourceByKey, sourceSample, TOKEN_PATTERN } from "./sources";
import { DEFAULT_DOC, type ProtoDoc } from "./doc";
import { PrototypeSwitcher } from "./switcher";
import { VariantAHeadingBar, VariantAPanel } from "./variant-a";
import { VariantBHeadingBar, VariantBPanel } from "./variant-b";
import { VariantCHeadingBar, VariantCPanel } from "./variant-c";

/* --------------------------------------------------------------- registry */

const VARIANTS = [
  { key: "A", name: "In-field popover", Panel: VariantAPanel, HeadingBar: VariantAHeadingBar },
  { key: "B", name: "Dual-mode + inline list", Panel: VariantBPanel, HeadingBar: VariantBHeadingBar },
  { key: "C", name: "Typeahead + palette", Panel: VariantCPanel, HeadingBar: VariantCHeadingBar },
] as const;

type VariantKey = (typeof VARIANTS)[number]["key"];

interface PanelProps {
  doc: ProtoDoc;
  setDoc: (updater: (doc: ProtoDoc) => ProtoDoc) => void;
  entity: SampleEntity;
}

/* ------------------------------------------------------------ raw display */

/** The stored string with each token occurrence as a chip. */
function RawWithChips({ raw }: { raw: string }) {
  const nodes: ReactNode[] = [];
  let last = 0;

  for (const match of raw.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(raw.slice(last, index));
    nodes.push(<TokenChip key={index}>{match[1]}</TokenChip>);
    last = index + match[0].length;
  }
  if (last < raw.length) nodes.push(raw.slice(last));

  return <>{nodes}</>;
}

/* ------------------------------------------------------------ mock palette */

const MOCK_ELEMENTS = [
  { name: "Heading", icon: Heading2 },
  { name: "Text", icon: Type },
  { name: "Image", icon: ImageIcon },
  { name: "Button", icon: MousePointerClick },
  { name: "Separator", icon: Minus },
  { name: "Icon", icon: Smile },
  { name: "Latest posts", icon: Newspaper },
  { name: "Reviews", icon: Star },
];

function ElementsMock() {
  const [search, setSearch] = useState("");
  const matches = MOCK_ELEMENTS.filter((element) =>
    element.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="flex h-full w-full flex-col bg-background">
      <div className="border-b py-4 text-center text-base font-bold">Elements</div>
      <div className="p-2">
        <div className="relative">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search…"
            className="h-8 pl-7 text-xs"
          />
          <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>
      <div className="flex flex-col gap-y-0.5 p-2 pt-0">
        {matches.map((element) => (
          <div
            key={element.name}
            className="flex items-center gap-x-2 rounded px-2 py-1.5 text-xs hover:bg-accent"
          >
            <element.icon className="size-3.5 text-muted-foreground" />
            {element.name}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ shell */

export function DynamicTagsPickerPrototype({
  initialVariant,
}: {
  initialVariant?: string;
}) {
  const [variantKey, setVariantKey] = useState<VariantKey>(
    (VARIANTS.some((variant) => variant.key === initialVariant)
      ? initialVariant
      : "A") as VariantKey,
  );
  const variant = VARIANTS.find((candidate) => candidate.key === variantKey) ?? VARIANTS[0];

  const [doc, setDocState] = useState<ProtoDoc>(DEFAULT_DOC);
  const setDoc = (updater: (doc: ProtoDoc) => ProtoDoc) => setDocState((current) => updater(current));

  const [entityId, setEntityId] = useState(SAMPLE_POSTS[0].id);
  const entity = SAMPLE_POSTS.find((post) => post.id === entityId) ?? SAMPLE_POSTS[0];

  const [headingEditing, setHeadingEditing] = useState(false);
  const [showStored, setShowStored] = useState(false);
  const [jsonOpen, setJsonOpen] = useState(false);
  const router = useRouter();

  const headingRef = useRef<HTMLDivElement | null>(null);
  const headingTextRef = useRef(doc.heading);

  // Keep the latest raw heading available to the enter-edit effect below.
  useEffect(() => {
    headingTextRef.current = doc.heading;
  }, [doc.heading]);

  // Entering canvas edit mode: fill the contenteditable imperatively (it stays
  // uncontrolled while editing so React never resets the caret) and place the
  // caret at the end.
  useEffect(() => {
    if (!headingEditing) return;
    const el = headingRef.current;
    if (!el) return;
    el.textContent = headingTextRef.current;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [headingEditing]);

  /** Drop token text at the canvas caret (variants A and B). */
  const insertToken = (token: string) => {
    const el = headingRef.current;
    if (!el) return;
    el.focus();
    document.execCommand("insertText", false, token);
    setDocState((current) => ({ ...current, heading: el.innerText }));
  };

  /** Replace the raw heading text (variant C's typeahead completion). */
  const setRaw = (updater: (raw: string) => string) =>
    setDocState((current) => ({ ...current, heading: updater(current.heading) }));

  const Panel = variant.Panel;
  const HeadingBar = variant.HeadingBar;

  const resolvedImage =
    doc.image.kind === "dynamic" ? sourceSample(doc.image.source, entity) : doc.image.src;
  const resolvedHref =
    doc.buttonLink.kind === "dynamic"
      ? sourceSample(doc.buttonLink.source, entity)
      : doc.buttonLink.smartType === "page"
        ? (doc.buttonLink.pageId ? `/page/${doc.buttonLink.pageId}/` : "")
        : doc.buttonLink.url;

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col overflow-hidden">
      <div className="grid grid-cols-[300px_1fr_300px] grid-rows-1 flex-1 overflow-hidden">
        {/* Left column: the palette, mocked */}
        <div className="h-full overflow-hidden border-r">
          <ElementsMock />
        </div>

        {/* Center column: the canvas, resolved against the sample entity */}
        <div className="relative flex min-w-0 justify-center overflow-hidden bg-secondary">
          <div className="flex h-full w-full flex-col overflow-y-auto p-4">
            <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-x-4 pb-4">
              <div className="flex items-center gap-2">
                <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700">
                  Post template · Detail
                </span>
                <span className="text-[11px] text-muted-foreground">not persisted — prototype</span>
              </div>
              <div className="flex items-center gap-x-3">
                <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  Show stored values
                  <Switch checked={showStored} onCheckedChange={setShowStored} />
                </label>
                <Select value={entity.id} onValueChange={setEntityId}>
                  <SelectTrigger size="sm" id="sample-entity" className="h-8 w-52 bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SAMPLE_POSTS.map((post) => (
                      <SelectItem key={post.id} value={post.id}>
                        Sample: {post.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* The page */}
            <div className="mx-auto w-full max-w-2xl bg-background p-8 shadow-sm ring-1 ring-border">
              <div className="flex flex-col gap-y-8">
                {/* Heading block */}
                <div className="group relative">
                  {headingEditing ? (
                    <>
                      <HeadingBar
                        entity={entity}
                        insertToken={insertToken}
                        raw={doc.heading}
                        setRaw={setRaw}
                      />
                      <div
                        ref={headingRef}
                        contentEditable
                        suppressContentEditableWarning
                        role="textbox"
                        aria-multiline="false"
                        onInput={(event) => {
                          // Read the text before the updater: React may run it
                          // after the handler returns, when `currentTarget` has
                          // been reset to null.
                          const text = event.currentTarget.innerText;
                          setDocState((current) => ({
                            ...current,
                            heading: text,
                          }));
                        }}
                        onBlur={() => setHeadingEditing(false)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") event.currentTarget.blur();
                        }}
                        className="rounded ring-2 ring-purple-400 focus:outline-none"
                      />
                      <p className="pt-1 text-[10px] text-muted-foreground">
                        Editing: raw tokens visible · click away to see them resolved
                      </p>
                    </>
                  ) : (
                    <>
                      <span className="absolute -top-5 left-0 hidden text-[10px] font-medium text-muted-foreground group-hover:block">
                        Heading — click to edit on canvas
                      </span>
                      <h2 className="text-2xl font-bold" onClick={() => setHeadingEditing(true)}>
                        {showStored ? <RawWithChips raw={doc.heading} /> : resolveText(doc.heading, entity)}
                      </h2>
                    </>
                  )}
                </div>

                {/* Post body block (the dedicated block, mocked) */}
                <div className="rounded border border-dashed p-4 text-sm text-muted-foreground">
                  <p className="pb-2 text-[10px] font-semibold uppercase tracking-wide">Post body</p>
                  {entity.excerpt} … (the dedicated block renders the TipTap body of the sample entity)
                </div>

                {/* Image block */}
                <div className="group relative">
                  <span className="absolute -top-5 left-0 hidden text-[10px] font-medium text-muted-foreground group-hover:block">
                    Image
                  </span>
                  {showStored && doc.image.kind === "dynamic" ? (
                    <div className="flex aspect-video w-full items-center justify-center rounded-md border bg-muted/60">
                      <TokenChip>{doc.image.source}</TokenChip>
                    </div>
                  ) : (
                    <div className="relative aspect-video w-full overflow-hidden rounded-md border bg-muted">
                      {resolvedImage ? (
                        <img src={resolvedImage} alt={resolveText(doc.imageAlt, entity)} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                          No image selected
                        </div>
                      )}
                      {doc.image.kind === "dynamic" && (
                        <span className="absolute bottom-2 right-2 rounded bg-purple-600/90 px-1.5 py-0.5 text-[10px] font-medium text-white">
                          dynamic · {sourceByKey(doc.image.source)?.label}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Button block */}
                <div className="group relative">
                  <span className="absolute -top-5 left-0 hidden text-[10px] font-medium text-muted-foreground group-hover:block">
                    Button
                  </span>
                  <a
                    href={resolvedHref || "#"}
                    onClick={(event) => event.preventDefault()}
                    className="inline-flex rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
                  >
                    {showStored ? <RawWithChips raw={doc.buttonLabel} /> : resolveText(doc.buttonLabel, entity)}
                  </a>{" "}
                  {showStored && (
                    <span className="ml-2 text-[11px] text-muted-foreground">
                      href:{" "}
                      {doc.buttonLink.kind === "dynamic" ? (
                        <TokenChip>{doc.buttonLink.source}</TokenChip>
                      ) : (
                        <code className="font-mono">{resolvedHref || "—"}</code>
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <p className="mx-auto max-w-2xl pt-4 text-[11px] leading-4 text-muted-foreground">
              Everything purple is dynamic and resolves against the sample entity above. The stored
              values (raw strings with tokens, whole-value unions) are one `puckData`: open{" "}
              <span className="font-medium">puckData</span> in the bottom bar to watch them change
              identically across variants.
            </p>
          </div>
        </div>

        {/* Right column: the properties panel, per variant */}
        <div className="flex h-full flex-col border-l">
          <div className="border-b py-3 text-center text-sm font-bold">Properties</div>
          <p className="px-2 py-2 text-center text-[10px] text-muted-foreground">
            all three blocks shown, for comparison
          </p>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-24">
            <Panel doc={doc} setDoc={setDoc} entity={entity} />
          </div>
        </div>
      </div>

      {jsonOpen && (
        <div className="fixed bottom-20 left-4 z-50 max-h-72 w-96 overflow-auto rounded-md border bg-background p-3 shadow-xl">
          <p className="pb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Stored puckData (live)
          </p>
          <pre className="whitespace-pre-wrap font-mono text-[10px] leading-4 text-foreground">
            {JSON.stringify(doc, null, 2)}
          </pre>
        </div>
      )}

      <PrototypeSwitcher
        variants={VARIANTS.map(({ key, name }) => ({ key, name }))}
        current={variantKey}
        onSelect={(key) => {
          setVariantKey(key as VariantKey);
          router.replace(`/admin/prototype/dynamic-tags-picker/?variant=${key}`, {
            scroll: false,
          });
        }}
        jsonOpen={jsonOpen}
        onToggleJson={() => setJsonOpen((open) => !open)}
      />
    </div>
  );
}
