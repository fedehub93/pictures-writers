import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import { findDynamicTokens } from "@/shared/lib/dynamic-token-grammar";

export const DYNAMIC_TOKEN_CHIP_EXTENSION = "dynamicTokenChip";

/**
 * View-only ProseMirror decoration for `{{ sourceKey }}` tokens inside Content
 * fields (ADR-0058). The document stores plain text — zero schema change, so
 * marks like bold, highlight and link apply to a token exactly as to any text
 * and a downgrade cannot lose content. The chip span exists only in the live
 * editor view: `editor.getHTML()` and the public render never see it.
 */
export const DynamicTokenChip = Extension.create({
  name: DYNAMIC_TOKEN_CHIP_EXTENSION,

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey(DYNAMIC_TOKEN_CHIP_EXTENSION),
        props: {
          decorations(state) {
            const decorations: Decoration[] = [];

            state.doc.descendants((node, pos) => {
              if (!node.isText) return;
              const text = node.text ?? "";
              if (!text.includes("{{")) return;

              for (const token of findDynamicTokens(text)) {
                if (token.escaped) continue;

                decorations.push(
                  Decoration.inline(pos + token.index, pos + token.end, {
                    class: "puck-dynamic-token",
                    "data-dynamic-token": token.key,
                  }),
                );
              }
            });

            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});

/**
 * Add the chip decoration to one editor richtext field descriptor without
 * touching the shared public descriptor or the stored document schema.
 */
export function withDynamicTokenChipExtension<
  T extends {
    type?: string;
    tiptap?: { extensions?: readonly unknown[] };
  },
>(field: T): T {
  if (field.type !== "richtext") return field;

  const extensions = field.tiptap?.extensions ?? [];
  if (
    extensions.some(
      (extension) =>
        (extension as { name?: string } | undefined)?.name ===
        DYNAMIC_TOKEN_CHIP_EXTENSION,
    )
  ) {
    return field;
  }

  return {
    ...field,
    tiptap: {
      ...field.tiptap,
      extensions: [...extensions, DynamicTokenChip],
    },
  };
}
