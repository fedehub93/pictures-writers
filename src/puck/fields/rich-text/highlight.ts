import {
  getStyleProperty,
  isValidCSSStyleValue,
  Mark,
  mergeAttributes,
} from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";

/**
 * Semantic inline highlight shared by the Puck rich text editor and the public
 * render config.
 *
 * The document stores only the highlight's colour (a theme token reference or
 * a literal colour) and an optional semantic variant. Padding, radius and
 * line-break geometry are resolved from the installation stylesheet so stored
 * content stays portable.
 */
const HIGHLIGHT_VARIANT_ATTRIBUTE = "data-highlight-variant";

type RichTextHighlightAttributes = {
  color?: string | null;
  variant?: string | null;
};

type RichTextHighlightCommandAttributes =
  | string
  | RichTextHighlightAttributes;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    highlight: {
      /** Apply the semantic highlight mark with a background colour. */
      setHighlight: (
        attributes?: RichTextHighlightCommandAttributes,
      ) => ReturnType;
      /** Toggle the semantic highlight mark on the current selection. */
      toggleHighlight: (
        attributes?: RichTextHighlightCommandAttributes,
      ) => ReturnType;
      /** Remove the highlight mark without touching other marks. */
      unsetHighlight: () => ReturnType;
    };
  }
}

const normalizeHighlightAttributes = (
  attributes?: RichTextHighlightCommandAttributes,
): RichTextHighlightAttributes =>
  typeof attributes === "string" ? { color: attributes } : attributes ?? {};

const highlightColorOf = (element: HTMLElement): string | null => {
  const value =
    getStyleProperty(element, "background-color") ??
    element.style.backgroundColor;

  if (!value) return null;

  const normalized = value.replace(/['"]+/g, "").trim();
  return normalized.length > 0 ? normalized : null;
};

export const RichTextHighlightMark = Mark.create({
  name: "highlight",

  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => highlightColorOf(element),
        renderHTML: (attributes) => {
          if (!isValidCSSStyleValue(attributes.color)) return {};
          return { style: `background-color: ${attributes.color}` };
        },
      },
      variant: {
        default: null,
        parseHTML: (element) =>
          element.getAttribute(HIGHLIGHT_VARIANT_ATTRIBUTE) || null,
        renderHTML: (attributes) => {
          if (typeof attributes.variant !== "string" || !attributes.variant) {
            return {};
          }
          return { [HIGHLIGHT_VARIANT_ATTRIBUTE]: attributes.variant };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: "mark" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["mark", mergeAttributes(HTMLAttributes), 0];
  },

  addCommands() {
    const withExistingVariant = (
      state: EditorState,
      attributes: RichTextHighlightAttributes,
    ): RichTextHighlightAttributes => {
      if (attributes.variant !== undefined) return attributes;

      const existing = state.selection
        .$from.marks()
        .find((mark) => mark.type.name === this.name);
      const variant = existing?.attrs.variant;

      return typeof variant === "string" && variant.length > 0
        ? { ...attributes, variant }
        : attributes;
    };

    const resolveAttributes = (
      state: EditorState,
      attributes?: RichTextHighlightCommandAttributes,
    ) =>
      withExistingVariant(state, normalizeHighlightAttributes(attributes));

    return {
      setHighlight:
        (attributes) =>
        ({ state, commands }) =>
          commands.setMark(this.name, resolveAttributes(state, attributes)),
      toggleHighlight:
        (attributes) =>
        ({ state, commands }) =>
          commands.toggleMark(this.name, resolveAttributes(state, attributes)),
      unsetHighlight: () => ({ commands }) => commands.unsetMark(this.name),
    };
  },
});
