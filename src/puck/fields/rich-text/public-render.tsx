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
 * A Heading only accepts phrasing content, while the stored document is a
 * sequence of paragraphs. Flatten every paragraph's inline nodes into one
 * paragraph, with a hard break between consecutive paragraphs, so the shared
 * schema serializes tags, marks, links and highlights exactly as it does for
 * Text.
 */
function serializeHeadingRichText(
  doc: JSONContent,
  extensions: ReturnType<typeof extensionsFor>,
): string {
  const inline: JSONContent[] = [];
  let paragraphCount = 0;

  for (const node of doc.content ?? []) {
    if (node.type !== "paragraph") {
      continue;
    }

    if (paragraphCount > 0) {
      inline.push({ type: "hardBreak" });
    }

    paragraphCount += 1;
    inline.push(...(node.content ?? []));
  }

  if (inline.length === 0) {
    return "";
  }

  const html = generateHTML(
    {
      type: "doc",
      content: [{ type: "paragraph", content: inline }],
    },
    extensions,
  );

  return html.startsWith("<p>") && html.endsWith("</p>")
    ? html.slice(3, -4)
    : html;
}

/**
 * The public-only rich-text field transform installed on Puck's `<Render>`.
 *
 * It replaces Puck's lazy static shell (whose SSR fallback injects the stored
 * HTML raw) with a schema-normalised serialization computed synchronously on
 * both the server and the client. Text hands the clean paragraphs to its root;
 * Heading hands phrasing-only inline content to the heading element.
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
    html =
      richtextField === richTextDescriptors.heading
        ? serializeHeadingRichText(normalized, extensions)
        : generateHTML(normalized, extensions);
  } catch {
    // Malformed stored content must not take the published page down. Fall
    // back to empty rich text; the schema never lets raw stored markup through.
  }

  return createPublicRichTextHtml(html);
}
