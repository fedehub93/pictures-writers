"use client";

import "client-only";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { Braces } from "lucide-react";

import {
  findOpenDynamicTokenFragment,
} from "@/shared/lib/dynamic-token-grammar";
import { sourcesForCategory } from "@/shared/lib/dynamic-picker";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

import { DynamicSourcePopover } from "./source-popover";
import { useDynamicPickerSources } from "./use-dynamic-picker-sources";

type RichTextTypeahead = {
  from: number;
  to: number;
  query: string;
  left: number;
  top: number;
};

/**
 * The canvas inline-toolbar dynamic control for Content fields (Heading, Text).
 *
 * It adds the small `{}` button to Puck's rich-text menu and listens for an
 * unclosed `{{` at the caret: both triggers open the exact same picker popover
 * as the sidebar fields. Picking inserts the token as plain text in the Tiptap
 * document; the chip is only the view-only decoration from
 * `DynamicTokenChip`, and existing marks apply to it as to any text.
 */
export function DynamicRichTextControl({ editor }: { editor: Editor }) {
  const allSources = useDynamicPickerSources();
  const textSources = sourcesForCategory(allSources, "text");

  const [buttonOpen, setButtonOpen] = useState(false);
  const typeaheadRef = useRef<RichTextTypeahead | null>(null);
  const [typeahead, setTypeaheadState] = useState<RichTextTypeahead | null>(
    null,
  );

  const setTypeahead = useCallback((next: RichTextTypeahead | null) => {
    typeaheadRef.current = next;
    setTypeaheadState(next);
  }, []);

  useEffect(() => {
    if (textSources.length === 0) return;

    const detect = () => {
      const { state, view } = editor;
      const selection = state.selection;

      if (!selection.empty) {
        if (typeaheadRef.current) setTypeahead(null);
        return;
      }

      const from = selection.from;
      const lookbehind = Math.min(200, from);
      const textBefore = state.doc.textBetween(
        from - lookbehind,
        from,
        "\n",
        "\n",
      );
      const lookahead = Math.min(200, state.doc.content.size - from);
      const textAfter = state.doc.textBetween(
        from,
        from + lookahead,
        "\n",
        "\n",
      );
      const fragment = findOpenDynamicTokenFragment(textBefore, textAfter);

      if (!fragment) {
        if (typeaheadRef.current) setTypeahead(null);
        return;
      }

      const tokenFrom = from - (textBefore.length - fragment.start);
      let left = 0;
      let top = 0;
      try {
        const coords = view.coordsAtPos(from);
        left = coords.left;
        top = coords.bottom;
      } catch {
        // Editor not laid out yet; the popover opens at the viewport origin.
      }

      const next: RichTextTypeahead = {
        from: tokenFrom,
        to: from,
        query: fragment.query,
        left,
        top,
      };

      const current = typeaheadRef.current;
      if (
        current &&
        current.from === next.from &&
        current.to === next.to &&
        current.query === next.query
      ) {
        return;
      }

      setTypeahead(next);
    };

    editor.on("update", detect);
    editor.on("selectionUpdate", detect);

    return () => {
      editor.off("update", detect);
      editor.off("selectionUpdate", detect);
    };
  }, [editor, textSources.length, setTypeahead]);

  if (textSources.length === 0) return null;

  const container = editor.view.dom.ownerDocument.body;

  const insertToken = (key: string) => {
    editor.chain().focus().insertContent(`{{ ${key} }}`).run();
  };

  const pickFromTypeahead = (key: string) => {
    const current = typeaheadRef.current;
    typeaheadRef.current = null;
    setTypeaheadState(null);

    if (!current) return;

    editor
      .chain()
      .focus()
      .insertContentAt({ from: current.from, to: current.to }, `{{ ${key} }}`)
      .run();
  };

  const dismissTypeahead = () => {
    const current = typeaheadRef.current;
    setTypeahead(null);

    if (current) {
      editor
        .chain()
        .focus()
        .setTextSelection({ from: current.to, to: current.to })
        .run();
    }
  };

  return (
    <>
      <DynamicSourcePopover
        kind="text"
        sources={allSources}
        open={buttonOpen}
        onOpenChange={setButtonOpen}
        onPick={(key) => {
          setButtonOpen(false);
          insertToken(key);
        }}
        align="start"
        container={container}
        richTextMenu
        trigger={
          <Button
            type="button"
            variant="ghost"
            aria-label="Insert dynamic value"
            title="Dynamic value"
            aria-pressed={buttonOpen || typeahead !== null}
            className={cn(
              "flex h-7 items-center justify-center rounded p-0 transition-colors hover:bg-(--puck-color-grey-10) hover:text-(--puck-color-azure-04)",
              (buttonOpen || typeahead !== null) &&
                "bg-(--puck-color-grey-10) text-(--puck-color-azure-04)",
            )}
            onMouseDown={(event) => event.preventDefault()}
          >
            <Braces data-icon="inline-start" />
          </Button>
        }
      />

      {typeahead ? (
        <DynamicSourcePopover
          kind="text"
          sources={allSources}
          open
          onOpenChange={(next) => {
            if (!next) dismissTypeahead();
          }}
          onPick={pickFromTypeahead}
          initialQuery={typeahead.query}
          align="start"
          container={container}
          richTextMenu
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
    </>
  );
}
