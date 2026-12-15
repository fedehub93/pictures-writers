// @vitest-environment happy-dom
import type { Extensions, JSONContent } from "@tiptap/core";
import { Editor, generateHTML, generateJSON } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import { renderComponentConfigs } from "../render-config";
import { richTextFields } from "../fields/rich-text";
import { RichTextHighlightMark } from "../fields/rich-text/highlight";

type RichTextFieldShape = {
  options?: { link?: unknown };
  tiptap?: { extensions?: Extensions };
};

const editorField = richTextFields.heading as RichTextFieldShape;
const headingField = renderComponentConfigs.Heading?.fields?.text as
  | RichTextFieldShape
  | undefined;
const textField = renderComponentConfigs.Text?.fields?.text as
  | RichTextFieldShape
  | undefined;

const baseExtensions = StarterKit.configure({ link: false });

const withBase = (declared?: Extensions): Extensions => [
  baseExtensions,
  ...(declared ?? []),
];

const editorExtensions = withBase(editorField.tiptap?.extensions);
const publicExtensions = withBase(headingField?.tiptap?.extensions);

const editors: Editor[] = [];

const makeEditor = (
  extensions: Extensions,
  content: JSONContent | string,
) => {
  const editor = new Editor({ extensions, content });
  editors.push(editor);
  return editor;
};

const highlightedParagraph = (attrs: Record<string, unknown>): JSONContent => ({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "La nostra missione",
          marks: [{ type: "highlight", attrs }],
        },
      ],
    },
  ],
});

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
});

describe("Puck rich text highlight mark", () => {
  it("registers one highlight mark in the shared editor and public extensions", () => {
    expect(RichTextHighlightMark.name).toBe("highlight");

    const editorMarks = (editorField.tiptap?.extensions ?? []).filter(
      (extension) => extension.name === "highlight",
    );
    const headingMarks = (headingField?.tiptap?.extensions ?? []).filter(
      (extension) => extension.name === "highlight",
    );
    const textMarks = (textField?.tiptap?.extensions ?? []).filter(
      (extension) => extension.name === "highlight",
    );

    expect(editorMarks).toHaveLength(1);
    expect(headingMarks).toHaveLength(1);
    expect(textMarks).toHaveLength(1);
    expect(headingMarks[0]).toBe(RichTextHighlightMark);
    expect(textMarks[0]).toBe(RichTextHighlightMark);
    expect(headingField?.tiptap).toBe(editorField.tiptap);
  });

  it("renders a semantic mark with a theme token or literal inline background colour", () => {
    const tokenHtml = generateHTML(
      highlightedParagraph({ color: "var(--accent)" }),
      editorExtensions,
    );
    const literalHtml = generateHTML(
      highlightedParagraph({ color: "#ef4444" }),
      editorExtensions,
    );

    expect(tokenHtml).toContain("<mark ");
    expect(tokenHtml).toContain("background-color: var(--accent)");
    expect(tokenHtml).toContain(">La nostra missione</mark>");
    expect(literalHtml).toContain("background-color: #ef4444");
    expect(literalHtml).toContain(">La nostra missione</mark>");
  });

  it("keeps optional variant semantic and never stores geometry on the mark", () => {
    const html = generateHTML(
      highlightedParagraph({ color: "var(--accent)", variant: "soft" }),
      editorExtensions,
    );

    expect(html).toMatch(
      /<mark[^>]*data-highlight-variant="soft"[^>]*background-color: var\(--accent\)|<mark[^>]*background-color: var\(--accent\)[^>]*data-highlight-variant="soft"/,
    );

    const parsed = generateJSON(
      '<p><mark style="background-color: #ef4444; padding: 12px; border-radius: 8px">Testo</mark></p>',
      editorExtensions,
    );
    const attrs = parsed.content?.[0]?.content?.[0]?.marks?.[0]?.attrs ?? {};

    expect(attrs).toMatchObject({ color: "#ef4444" });
    expect(attrs).not.toHaveProperty("padding");
    expect(attrs).not.toHaveProperty("borderRadius");

    const roundTripped = generateHTML(parsed, editorExtensions);
    expect(roundTripped).toContain("background-color: #ef4444");
    expect(roundTripped).toContain(">Testo</mark>");
    expect(roundTripped).not.toContain("padding");
    expect(roundTripped).not.toContain("border-radius");
  });

  it("round-trips a highlight with variant through the real editor", () => {
    const editor = makeEditor(
      editorExtensions,
      '<p><mark data-highlight-variant="soft" style="background-color: var(--primary)">Frase</mark></p>',
    );

    const mark = editor.getJSON().content?.[0]?.content?.[0]?.marks?.[0];

    expect(mark).toMatchObject({
      type: "highlight",
      attrs: { color: "var(--primary)", variant: "soft" },
    });
    expect(editor.getHTML()).toContain('data-highlight-variant="soft"');
    expect(editor.getHTML()).toContain("background-color: var(--primary)");
    expect(editor.getHTML()).toContain(">Frase</mark>");
  });

  it("applies, changes and removes a highlight through editor commands", () => {
    const editor = makeEditor(editorExtensions, {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Frase da evidenziare" }] },
      ],
    });
    editor.commands.setTextSelection({ from: 1, to: 6 });

    expect(
      editor
        .chain()
        .focus()
        .setHighlight({ color: "var(--accent)" })
        .run(),
    ).toBe(true);
    expect(editor.getAttributes("highlight").color).toBe("var(--accent)");

    editor.commands.setTextSelection({ from: 1, to: 21 });
    expect(
      editor
        .chain()
        .focus()
        .setHighlight({ color: "#ef4444" })
        .run(),
    ).toBe(true);
    expect(editor.getAttributes("highlight").color).toBe("#ef4444");

    expect(editor.chain().focus().unsetHighlight().run()).toBe(true);
    expect(editor.isActive("highlight")).toBe(false);
    expect(JSON.stringify(editor.getJSON())).not.toContain('"highlight"');
    expect(editor.getText()).toBe("Frase da evidenziare");
  });

  it("combines highlight with text colour, a link and existing marks, and resets only highlight", () => {
    const editor = makeEditor(
      editorExtensions,
      '<p><a href="https://example.com/lab"><strong><em><u>Scopri</u></em></strong></a></p>',
    );
    editor.commands.setTextSelection({ from: 1, to: 7 });

    editor.commands.setColor("var(--primary)");
    editor.commands.setHighlight({ color: "var(--accent)" });

    expect(editor.isActive("highlight")).toBe(true);
    expect(editor.getAttributes("highlight").color).toBe("var(--accent)");
    expect(editor.getAttributes("textStyle").color).toBe("var(--primary)");
    expect(editor.isActive("link")).toBe(true);
    expect(editor.isActive("bold")).toBe(true);
    expect(editor.isActive("italic")).toBe(true);
    expect(editor.isActive("underline")).toBe(true);

    editor.commands.unsetHighlight();

    expect(editor.isActive("highlight")).toBe(false);
    expect(editor.getAttributes("textStyle").color).toBe("var(--primary)");
    expect(editor.isActive("link")).toBe(true);
    expect(editor.isActive("bold")).toBe(true);
    expect(editor.isActive("italic")).toBe(true);
    expect(editor.isActive("underline")).toBe(true);

    const html = editor.getHTML();
    expect(html).not.toContain("<mark");
    expect(html).toContain("color: var(--primary)");
    expect(html).toContain('href="https://example.com/lab"');
  });

  it("renders the same stored highlight on the public path as the editor", () => {
    const storedHtml =
      '<p><mark style="background-color: var(--accent)">La nostra missione</mark> <span style="color: var(--primary)">continua</span></p>';
    const editorDoc = generateJSON(storedHtml, editorExtensions);

    const editorHtml = generateHTML(editorDoc, editorExtensions);
    const publicHtml = generateHTML(
      generateJSON(storedHtml, publicExtensions),
      publicExtensions,
    );

    expect(publicHtml).toBe(editorHtml);
    expect(publicHtml).toContain("background-color: var(--accent)");
    expect(publicHtml).toContain(">La nostra missione</mark>");
    expect(publicHtml).toContain("color: var(--primary)");
  });
});

describe("inline highlight stylesheet", () => {
  it("resolves highlight geometry from theme variables with pill fallbacks", async () => {
    const { declarations, readPuckBaseRules } = await import(
      "./helpers/css-rules"
    );
    const rule = readPuckBaseRules().find(
      (candidate) => candidate.selector === ".puck-rich-text mark" && !candidate.media,
    );

    if (!rule) throw new Error("puck-base.css has no rule for .puck-rich-text mark");

    const properties = declarations(rule);
    const padding = properties.get("padding-inline");
    const radius = properties.get("border-radius");

    expect(padding).toMatch(/^var\(--highlight-padding,\s*.+\)$/);
    expect(radius).toMatch(/^var\(--highlight-radius,\s*.+\)$/);
    expect(properties.get("box-decoration-break")).toBe("clone");
    expect(properties.get("-webkit-box-decoration-break")).toBe("clone");
    expect(properties.get("color")).toBe("inherit");
  });

  it("keeps highlighted text readable in forced-colours mode with system colours", async () => {
    const { declarations, readPuckBaseRules } = await import(
      "./helpers/css-rules"
    );
    const rule = readPuckBaseRules().find(
      (candidate) =>
        candidate.selector === ".puck-rich-text mark" &&
        candidate.media === "@media (forced-colors: active)",
    );

    if (!rule) {
      throw new Error(
        "puck-base.css has no forced-colors rule for .puck-rich-text mark",
      );
    }

    const properties = declarations(rule);

    expect(properties.get("background-color")).toMatch(/^Mark\b/);
    expect(properties.get("color")).toMatch(/^MarkText\b/);
  });
});
