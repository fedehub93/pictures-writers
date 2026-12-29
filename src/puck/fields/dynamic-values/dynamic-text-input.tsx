"use client";

import "client-only";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type Ref,
  type SyntheticEvent,
} from "react";
import { Braces, TriangleAlert } from "lucide-react";

import {
  findOpenDynamicTokenFragment,
  findUnknownDynamicTokensInText,
  formatDynamicTokenReference,
  resolveDynamicTokensWithPreviews,
} from "@/shared/lib/dynamic-token-grammar";
import {
  sourcesForCategory,
  type DynamicPickerSource,
} from "@/shared/lib/dynamic-picker";
import type { DynamicSourceCategory } from "@/shared/lib/dynamic-sources";
import { cn } from "@/shared/lib/utils";
import { Input } from "@/shared/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea,
} from "@/shared/ui/input-group";
import { Textarea } from "@/shared/ui/textarea";

import { PANEL_CONTROL } from "@/puck/components/panel-control";

import { DynamicSourcePopover } from "./source-popover";
import { useDynamicPickerSources } from "./use-dynamic-picker-sources";

export type DynamicTextInputProps = {
  name: string;
  onChange: (val: string) => void;
  value?: string;
  placeholder?: string;
  className?: string;
  /**
   * Which source category the in-field picker offers. `false` keeps the plain
   * panel input (numbers, CSS IDs, raw URLs that are not dynamic fields), and
   * `text` (the default) is the composable free-text field.
   */
  dynamic?: DynamicSourceCategory | false;
  /**
   * Whole-value replace mode: picking a source calls this with its key instead
   * of inserting a `{{ key }}` token at the caret (a link target's dynamic
   * union). Typeahead is disabled because the stored value is the union, not
   * mixed text.
   */
  onDynamicSource?: (sourceKey: string) => void;
  /** Show the resolved-on-sample preview line under the field. */
  showResolvedLine?: boolean;
  /** Render a textarea instead of the single-line input. */
  multiline?: boolean;
  rows?: number;
};

type TextControlElement = HTMLInputElement | HTMLTextAreaElement;
type SelectionRange = { start: number; end: number };

type TypeaheadState = SelectionRange & {
  query: string;
  left: number;
  top: number;
};

/**
 * A panel text field that composes free text with `{{ sourceKey }}` tokens, or
 * replaces its whole value with one source when `onDynamicSource` is given.
 *
 * Two triggers open the same popover: the small `{}` button inside the control
 * (aligned to the right edge, popover aligned to it) and typing `{{`, which
 * opens the same list anchored at the caret. Without a picker catalog in
 * metadata the component degrades to the exact plain `TextInput` control.
 */
export function DynamicTextInput({
  name,
  onChange,
  value,
  placeholder,
  className,
  dynamic = "text",
  onDynamicSource,
  showResolvedLine = true,
  multiline = false,
  rows,
}: DynamicTextInputProps) {
  const allSources = useDynamicPickerSources();
  const compatible = useMemo(
    () => (dynamic === false ? [] : sourcesForCategory(allSources, dynamic)),
    [allSources, dynamic],
  );

  const inputRef = useRef<TextControlElement | null>(null);
  const valueRef = useRef(value ?? "");
  useEffect(() => {
    valueRef.current = value ?? "";
  }, [value]);

  const selectionRef = useRef<SelectionRange>({
    start: value?.length ?? 0,
    end: value?.length ?? 0,
  });
  const [buttonOpen, setButtonOpen] = useState(false);
  const typeaheadRef = useRef<TypeaheadState | null>(null);
  const [typeahead, setTypeaheadState] = useState<TypeaheadState | null>(null);

  const setTypeahead = useCallback((next: TypeaheadState | null) => {
    typeaheadRef.current = next;
    setTypeaheadState(next);
  }, []);

  const rawValue = value ?? "";
  const previews = useMemo(
    () => new Map(allSources.map((source) => [source.key, source.preview])),
    [allSources],
  );
  const knownKeys = useMemo(
    () => new Set(allSources.map((source) => source.key)),
    [allSources],
  );
  const resolvedPreview = useMemo(
    () => resolveDynamicTokensWithPreviews(rawValue, previews),
    [rawValue, previews],
  );
  const unknownTokens = useMemo(
    () => findUnknownDynamicTokensInText(rawValue, knownKeys),
    [rawValue, knownKeys],
  );

  if (compatible.length === 0) {
    if (multiline) {
      return (
        <Textarea
          id={name}
          value={rawValue}
          placeholder={placeholder}
          rows={rows}
          onChange={(event) => onChange(event.target.value)}
          className={cn(PANEL_CONTROL.textArea, className)}
        />
      );
    }

    return (
      <Input
        id={name}
        value={rawValue}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={cn(PANEL_CONTROL.box, PANEL_CONTROL.fill, className)}
        autoComplete="off"
      />
    );
  }

  const category: DynamicSourceCategory = dynamic === false ? "text" : dynamic;
  const allowTypeahead = dynamic !== false && !onDynamicSource;

  const captureSelection = (event: SyntheticEvent<TextControlElement>) => {
    const target = event.currentTarget;
    const length = target.value.length;
    selectionRef.current = {
      start: target.selectionStart ?? length,
      end: target.selectionEnd ?? length,
    };
  };

  const captureSelectionFromRef = () => {
    const input = inputRef.current;
    if (!input) return;
    // An unfocused input may report selectionStart 0 instead of the last
    // caret; keep the tracked/initial end-of-value position in that case.
    if (input.ownerDocument.activeElement !== input) return;
    const length = input.value.length;
    selectionRef.current = {
      start: input.selectionStart ?? length,
      end: input.selectionEnd ?? length,
    };
  };

  const focusAt = (position: number) => {
    const focus = () => {
      const input = inputRef.current;
      if (!input) return;
      input.focus();
      input.setSelectionRange(position, position);
    };

    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(focus);
    } else {
      focus();
    }
  };

  const replaceRange = (start: number, end: number, token: string) => {
    const current = valueRef.current;
    const next = current.slice(0, start) + token + current.slice(end);
    const caret = start + token.length;

    valueRef.current = next;
    selectionRef.current = { start: caret, end: caret };
    onChange(next);
    focusAt(caret);
  };

  const insertToken = (key: string, range?: SelectionRange) => {
    const token = `{{ ${key} }}`;
    const target = range ?? selectionRef.current;
    const current = valueRef.current;
    const start = Math.min(target.start, current.length);
    const end = Math.min(Math.max(target.end, start), current.length);
    replaceRange(start, end, token);
  };

  const clearTypeahead = () => {
    setTypeahead(null);
  };

  const syncTypeahead = (nextValue: string, caret: number) => {
    if (!allowTypeahead) return;

    const before = nextValue.slice(0, caret);
    const fragment = findOpenDynamicTokenFragment(
      before,
      nextValue.slice(caret),
    );
    if (!fragment) {
      clearTypeahead();
      return;
    }

    const coords = measureInputCaret(inputRef.current, caret);
    setTypeahead({
      start: fragment.start,
      end: caret,
      query: fragment.query,
      left: coords.left,
      top: coords.top,
    });
  };

  const handlePick = (key: string, fromTypeahead?: TypeaheadState | null) => {
    if (onDynamicSource) {
      onDynamicSource(key);
      return;
    }

    if (fromTypeahead) {
      typeaheadRef.current = null;
      setTypeaheadState(null);
      insertToken(key, fromTypeahead);
      return;
    }

    insertToken(key);
  };

  const handleChange = (event: ChangeEvent<TextControlElement>) => {
    const nextValue = event.target.value;
    const caret = event.target.selectionStart ?? nextValue.length;

    valueRef.current = nextValue;
    captureSelection(event);
    onChange(nextValue);

    if (allowTypeahead) {
      syncTypeahead(nextValue, caret);
    } else {
      clearTypeahead();
    }
  };

  const hasTypeahead = typeahead !== null && allowTypeahead;

  return (
    <div className={cn("flex flex-col gap-y-1", className)}>
      <InputGroup
        className={cn(
          PANEL_CONTROL.fill,
          multiline ? "min-h-16" : PANEL_CONTROL.height,
          "relative rounded-md",
        )}
      >
        {multiline ? (
          <InputGroupTextarea
            ref={inputRef as Ref<HTMLTextAreaElement>}
            id={name}
            value={rawValue}
            placeholder={placeholder}
            rows={rows}
            onChange={handleChange}
            onFocus={captureSelection}
            onSelect={captureSelection}
            onKeyUp={captureSelection}
            onClick={captureSelection}
            className="text-xs!"
          />
        ) : (
          <InputGroupInput
            ref={inputRef as Ref<HTMLInputElement>}
            id={name}
            value={rawValue}
            placeholder={placeholder}
            onChange={handleChange}
            onFocus={captureSelection}
            onSelect={captureSelection}
            onKeyUp={captureSelection}
            onClick={captureSelection}
            className={PANEL_CONTROL.box}
            autoComplete="off"
          />
        )}
        <InputGroupAddon align="inline-end" className="pr-1">
          <DynamicSourcePopover
            kind={category}
            sources={allSources}
            open={buttonOpen}
            onOpenChange={(next) => {
              if (next) {
                captureSelectionFromRef();
                clearTypeahead();
              }
              setButtonOpen(next);
            }}
            onPick={(key) => {
              setButtonOpen(false);
              handlePick(key);
            }}
            align="end"
            trigger={
              <InputGroupButton
                size="icon-xs"
                variant="ghost"
                title="Dynamic value"
                aria-label="Insert dynamic value"
                className={cn(
                  "size-6 text-muted-foreground hover:text-primary",
                  (buttonOpen || hasTypeahead) && "bg-accent text-primary",
                )}
                onMouseDown={(event) => {
                  event.preventDefault();
                  captureSelectionFromRef();
                }}
              >
                <Braces strokeWidth={2.5} />
              </InputGroupButton>
            }
          />
        </InputGroupAddon>

        {hasTypeahead ? (
          <DynamicSourcePopover
            kind={category}
            sources={allSources}
            open
            onOpenChange={(next) => {
              if (next) return;
              const current = typeaheadRef.current;
              setTypeahead(null);
              if (current) focusAt(current.end);
            }}
            onPick={(key) => handlePick(key, typeaheadRef.current)}
            initialQuery={typeahead.query}
            align="start"
            trigger={
              <span
                aria-hidden="true"
                style={{
                  position: "fixed",
                  left: typeahead.left,
                  top: typeahead.top,
                  width: 1,
                  height: 1,
                  pointerEvents: "none",
                }}
              />
            }
          />
        ) : null}
      </InputGroup>

      {showResolvedLine && allSources.length > 0 && rawValue.includes("{{") ? (
        <ResolvedPreviewLine
          resolved={resolvedPreview}
          unknownTokens={unknownTokens}
        />
      ) : null}
    </div>
  );
}

/** Multiline panel field with the same dynamic picker as DynamicTextInput. */
export function DynamicTextarea(
  props: Omit<DynamicTextInputProps, "multiline">,
) {
  return <DynamicTextInput {...props} multiline />;
}

/** The resolved sample value and the non-blocking unknown-token warning. */
export function ResolvedPreviewLine({
  resolved,
  unknownTokens,
}: {
  resolved: string;
  unknownTokens: readonly string[];
}) {
  return (
    <div className="flex flex-col gap-y-0.5">
      <p className="text-[11px] leading-4 text-muted-foreground">
        <span className="text-primary">→</span>{" "}
        {resolved || "Empty on this sample"}
      </p>
      {unknownTokens.length > 0 ? (
        <p className="flex items-start gap-1 text-[11px] leading-4 text-destructive">
          <TriangleAlert className="mt-px size-3 shrink-0" />
          <span>
            Unrecognized token{unknownTokens.length > 1 ? "s" : ""}{" "}
            {unknownTokens.map(formatDynamicTokenReference).join(", ")} —
            renders as literal text.
          </span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Approximate the caret's viewport coordinates inside an input. Uses a hidden
 * mirror span with the input's computed font; when layout is unavailable (the
 * DOM test environment) it falls back to the control's left/bottom edge.
 */
function measureInputCaret(
  input: TextControlElement | null,
  position: number,
): { left: number; top: number } {
  if (!input) return { left: 0, top: 0 };

  const rect = input.getBoundingClientRect();
  const fallback = { left: rect.left, top: rect.bottom };

  if (typeof document === "undefined" || typeof window === "undefined") {
    return fallback;
  }

  try {
    const style = window.getComputedStyle(input);
    const mirror = document.createElement("span");
    mirror.textContent = input.value.slice(0, position);
    Object.assign(mirror.style, {
      position: "fixed",
      visibility: "hidden",
      whiteSpace: "pre",
      left: "0",
      top: "0",
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      letterSpacing: style.letterSpacing,
    });
    document.body.appendChild(mirror);
    const width = mirror.getBoundingClientRect().width;
    mirror.remove();

    const paddingLeft = Number.parseFloat(style.paddingLeft) || 0;
    const borderLeft = Number.parseFloat(style.borderLeftWidth) || 0;
    return {
      left: rect.left + paddingLeft + borderLeft + width,
      top: rect.bottom,
    };
  } catch {
    return fallback;
  }
}

export type { DynamicPickerSource };
