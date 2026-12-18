import type {
  BaseField,
  Field,
  FieldTransformFnParams,
  RichtextField,
} from "@puckeditor/core";
import type { JSONContent } from "@tiptap/core";
import { generateHTML, generateJSON } from "@tiptap/html";
import StarterKit, { type StarterKitOptions } from "@tiptap/starter-kit";

import { createPublicRichTextHtml } from "@/puck/lib/public-rich-text";

import { richTextDescriptors } from "./presets";

/**
 * The CSS-module class name Puck 0.24.2 gives its static rich-text shell.
 *
 * Heading still uses Puck's current renderer between this ticket and the
 * Heading phrasing-content ticket. The class is reproduced here so that a
 * published Heading keeps exactly the wrapper it shipped with; it goes away
 * with the Heading branch.
 */
const PUCK_RICH_TEXT_SHELL_CLASS = "_RichTextEditor_5wzos_1";

/**
 * Build the same Tiptap schema the editor and Puck's built-in renderer use:
 * Puck's base rich-text options (mirrored through StarterKit) followed by the
 * descriptor's shared extensions. The editor-only editor plugins in StarterKit
 * are irrelevant to parsing and serialization, so they are left off.
 */
function extensionsFor(field: RichtextField) {
  const options = (field.options ?? {}) as Record<string, unknown>;

  const starterKitOptions = {
    blockquote: options.blockquote,
    bold: options.bold,
    bulletList: options.bulletList,
    code: options.code,
    codeBlock: options.codeBlock,
    document: options.document,
    dropcursor: false,
    gapcursor: false,
    hardBreak: options.hardBreak,
    heading: options.heading,
    horizontalRule: options.horizontalRule,
    italic: options.italic,
    listItem: options.listItem,
    listKeymap: options.listKeymap,
    // The shared descriptor registers the project's safe link mark itself.
    link: false,
    orderedList: options.orderedList,
    paragraph: options.paragraph,
    strike: options.strike,
    text: options.text,
    trailingNode: false,
    underline: options.underline,
    undoRedo: false,
  } as Partial<StarterKitOptions>;

  return [
    StarterKit.configure(starterKitOptions),
    ...(field.tiptap?.extensions ?? []),
  ];
}

type StoredRichText = string | JSONContent | null | undefined;

/**
 * Normalise a stored rich-text value exactly as Puck's built-in renderer does:
 * a doc object passes through, HTML is parsed through the shared schema, a
 * plain string becomes one paragraph and empty input becomes an empty doc.
 */
function normalizeRichText(
  content: StoredRichText,
  extensions: ReturnType<typeof extensionsFor>,
): JSONContent {
  if (typeof content === "object" && content?.type === "doc") {
    return content;
  }

  if (typeof content === "string") {
    if (!content) {
      return { type: "doc", content: [] };
    }

    const isHtml = /<\/?[a-z][\s\S]*>/i.test(content);

    if (isHtml) {
      return generateJSON(content, extensions);
    }

    return {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: content }] },
      ],
    };
  }

  return { type: "doc", content: [] };
}

/**
 * The public-only rich-text field transform installed on Puck's `<Render>`.
 *
 * It replaces Puck's lazy static shell (whose SSR fallback injects the stored
 * HTML raw) with a schema-normalised serialization computed synchronously on
 * both the server and the client. Text hands the clean paragraphs to its root;
 * Heading keeps Puck's current wrapper until the Heading phrasing-content
 * ticket adds its branch here.
 */
export function renderPublicRichText({
  value,
  field,
}: FieldTransformFnParams<Field | ({ type: string } & BaseField)>) {
  const richtextField = field as RichtextField;
  const extensions = extensionsFor(richtextField);

  let html = "";

  try {
    const normalized = normalizeRichText(value as StoredRichText, extensions);
    html = generateHTML(normalized, extensions);
  } catch {
    // Malformed stored content must not take the published page down. Fall
    // back to empty rich text; the schema never lets raw stored markup through.
  }

  if (richtextField === richTextDescriptors.text) {
    return createPublicRichTextHtml(html);
  }

  return (
    <div className={PUCK_RICH_TEXT_SHELL_CLASS}>
      <div className="rich-text" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
