// @vitest-environment happy-dom
import type { Data, PuckContext } from "@puckeditor/core";
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { config } from "../config";
import { renderTextBlock } from "../blocks/Text/render";
import type { TextBlockProps } from "../blocks/Text/types";
import { richTextFields } from "../fields/rich-text";
import {
  RICH_TEXT_PLACEHOLDERS,
  richTextDescriptors,
} from "../fields/rich-text/presets";
import { pageRenderConfig, PuckRender } from "../render-config";

import { declarations, readPuckBaseRules } from "./helpers/css-rules";
import { installPuckBaseStyles } from "./helpers/puck-base-css";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

const renderText = (props: TextBlockProps = {}) =>
  renderToStaticMarkup(renderTextBlock({ id: "text", puck: PUCK, ...props }));

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(() => {
  if (root) act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function publicDocument(node: {
  type: "Text" | "Heading";
  id: string;
  text: unknown;
}): Data {
  return {
    root: { props: {} },
    content: [
      {
        type: node.type,
        props: {
          id: node.id,
          ...(node.type === "Heading" ? { level: "h2" } : {}),
          text: node.text,
        },
      },
    ],
  };
}

function publicTextDocument(text: unknown) {
  return publicDocument({ type: "Text", id: "text", text });
}

/**
 * Render the stored value through the public Puck `<PuckRender>` path, the way
 * the page does: the public-only rich-text transform resolves the string
 * through the shared schema, so a plain value becomes a paragraph instead of
 * raw text. happy-dom gives the client render the DOM Tiptap needs; the editor
 * canvas path is Puck's own component.
 */
async function renderPublicContainer(text: unknown) {
  return mountPublicRoot(publicTextDocument(text));
}

async function mountPublicRoot(data: ReturnType<typeof publicDocument>) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);

  await act(async () => {
    root!.render(<PuckRender initialData={data} />);
  });
  await act(async () => {});

  const container = host.querySelector(".puck-rich-text");

  if (!container) throw new Error("public render has no rich text container");

  return container as HTMLElement;
}

async function renderPublicText(text: unknown) {
  const container = await renderPublicContainer(text);

  return container.innerHTML;
}

async function hydratePublicRoot(data: ReturnType<typeof publicDocument>) {
  host = document.createElement("div");
  document.body.append(host);

  const serverMarkup = renderToStaticMarkup(<PuckRender initialData={data} />);
  host.innerHTML = serverMarkup;

  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);

  try {
    root = hydrateRoot(host, <PuckRender initialData={data} />);
    await act(async () => {});
  } finally {
    errors.mockRestore();
  }

  return { serverMarkup, hydratedMarkup: host.innerHTML };
}

function expectCleanPublicText(container: HTMLElement) {
  expect(container.classList.contains("puck-rich-text")).toBe(true);
  expect(container.querySelector(".rich-text")).toBeNull();
  expect(container.querySelector("[class*='RichTextEditor']")).toBeNull();
  expect(container.querySelector("[contenteditable]")).toBeNull();
  expect(container.querySelector("[data-placeholder]")).toBeNull();
}

describe("public rich text highlight", () => {
  it("renders the stored semantic mark with its inline background colour", async () => {
    const html = await renderPublicText(
      '<p><mark style="background-color: var(--accent)">La nostra missione</mark></p>',
    );

    const mark = document.createElement("div");
    mark.innerHTML = html;
    const highlighted = mark.querySelector("mark");

    expect(highlighted).not.toBeNull();
    expect(highlighted?.getAttribute("style")).toContain(
      "background-color: var(--accent)",
    );
    expect(highlighted?.textContent).toBe("La nostra missione");
    expect(highlighted?.getAttribute("data-highlight-variant")).toBeNull();
  });
});

describe("public Text rich-text renderer", () => {
  it("emits paragraphs directly under the block root with no editor wrappers", async () => {
    const container = await renderPublicContainer("Hello");

    expectCleanPublicText(container);
    expect(container.outerHTML).toBe(
      '<div class="block puck-dim puck-typo puck-block-root puck-rich-text"><p>Hello</p></div>',
    );
  });

  it("keeps multiple paragraphs, bold/italic marks, links and highlights", async () => {
    const container = await renderPublicContainer(
      '<p>One <strong>bold</strong> <em>italic</em> <a href="/blog/">link</a></p>' +
        '<p>Two <mark style="background-color: var(--accent)">highlight</mark></p>',
    );
    const paragraphs = [...container.children];

    expectCleanPublicText(container);
    expect(paragraphs.map((paragraph) => paragraph.tagName)).toEqual([
      "P",
      "P",
    ]);
    expect(paragraphs[0]!.innerHTML).toBe(
      'One <strong>bold</strong> <em>italic</em> <a href="/blog/">link</a>',
    );
    expect(paragraphs[1]!.querySelector("mark")?.textContent).toBe("highlight");
    expect(
      paragraphs[1]!.querySelector("mark")?.getAttribute("style"),
    ).toContain("background-color: var(--accent)");
  });

  it("degrades an unsafe stored link through the shared allow-list", async () => {
    const html = await renderPublicText(
      '<p><a href="javascript:alert(1)">Click</a></p>',
    );

    expect(html).toBe("<p>Click</p>");
    expect(html).not.toContain("<a");
  });

  it("strips scripts, handlers and control-character links from stored HTML", async () => {
    const html = await renderPublicText(
      '<p>Safe<script>alert(1)</script><img src="x" onerror="alert(1)">' +
        '<a href="\u0001javascript:alert(1)">Click</a></p>',
    );

    expect(html).toBe("<p>SafeClick</p>");
  });

  it("drops an unsafe stored link mark", async () => {
    const linkedDoc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "text",
              text: "Click",
              marks: [
                { type: "link", attrs: { href: "\u0001javascript:alert(1)" } },
              ],
            },
          ],
        },
      ],
    };
    const linked = await renderPublicContainer(linkedDoc);

    expect(linked.innerHTML).toBe("<p><span>Click</span></p>");
  });

  it("publishes malformed stored content as an empty root", async () => {
    const malformed = await renderPublicContainer({
      type: "doc",
      content: [{ type: "not-a-node" }],
    });

    expect(malformed.innerHTML).toBe("");
  });

  it("keeps headings and lists inside Text content", async () => {
    const html = await renderPublicText(
      '<h3>Title</h3><ul><li><p>Item</p></li></ul>',
    );

    expect(html).toContain("<h3>Title</h3>");
    expect(html).toContain("<ul><li><p>Item</p></li></ul>");
  });

  it("publishes empty content as an empty root and an empty paragraph as a paragraph", async () => {
    const empty = await renderPublicContainer("");

    expectCleanPublicText(empty);
    expect(empty.innerHTML).toBe("");

    const emptyParagraph = await renderPublicContainer("<p></p>");

    expectCleanPublicText(emptyParagraph);
    expect(emptyParagraph.innerHTML).toBe("<p></p>");
  });

  it("emits identical markup on the server and after hydration", async () => {
    const data = publicTextDocument(
      '<p>Hello <strong>bold</strong> <a href="/blog/">link</a> <mark style="background-color: var(--accent)">hi</mark></p><p>Second</p>',
    );
    const { serverMarkup, hydratedMarkup } = await hydratePublicRoot(data);

    expect(serverMarkup).toContain(
      '<p>Hello <strong>bold</strong> <a href="/blog/">link</a> <mark style="background-color: var(--accent);">hi</mark></p><p>Second</p>',
    );
    expect(serverMarkup).not.toContain('class="rich-text"');
    expect(serverMarkup).not.toContain("RichTextEditor");
    expect(hydratedMarkup).toBe(serverMarkup);
  });

  it("leaves Heading on Puck's static rich-text shell until the Heading ticket", () => {
    const html = renderToStaticMarkup(
      <PuckRender
        initialData={publicDocument({
          type: "Heading",
          id: "heading",
          text: "<p>Heading</p>",
        })}
      />,
    );

    expect(html).toContain("<h2 ");
    expect(html).toContain('<div class="_RichTextEditor_5wzos_1">');
    expect(html).toContain('<div class="rich-text"><p>Heading</p></div>');
  });
});

describe("Text block", () => {
  it("renders a div root with the rich text container classes", () => {
    const html = renderText({ text: "Hello" });

    expect(html.startsWith("<div ")).toBe(true);
    expect(html).toContain("</div>");
    expect(html).toContain("block puck-dim puck-typo puck-block-root puck-rich-text");
  });

  it("drops the textarea-era whitespace-pre-line", () => {
    const html = renderText({ text: "Hello\nWorld" });

    expect(html).not.toContain("whitespace-pre-line");
    expect(html).toContain("Hello\nWorld");
  });

  it("renders the container even when the text is empty", () => {
    const html = renderText({});

    expect(html).toBe(
      '<div class="block puck-dim puck-typo puck-block-root puck-rich-text"></div>',
    );
  });

  it("renders typography as responsive CSS custom properties", () => {
    const html = renderText({
      text: "Styled",
      styles: {
        base: {
          typography: {
            desktop: {
              fontSize: "18px",
              textAlign: "center",
              color: "var(--primary)",
            },
            tablet: { fontSize: "16px" },
          },
        },
      },
    });

    expect(html).toContain("--fs-d:18px");
    expect(html).toContain("--fs-t:16px");
    expect(html).toContain("--ta-d:center");
    expect(html).toContain("--tc-d:var(--primary)");
  });

  it("renders size and spacing as responsive CSS custom properties", () => {
    const html = renderText({
      text: "Spaced",
      styles: {
        base: {
          size: { desktop: { width: "100%", height: "50vh" } },
          spacing: {
            desktop: { marginTop: "12px" },
            tablet: { paddingBottom: "8px" },
          },
        },
      },
    });

    expect(html).toContain("--w-d:100%");
    expect(html).toContain("--h-d:50vh");
    expect(html).toContain("--mt-d:12px");
    expect(html).toContain("--pb-t:8px");
  });

  it("paints authored decoration on the div root", () => {
    const html = renderText({
      text: "Decorated",
      styles: {
        base: {
          decoration: {
            desktop: {
              backgroundColor: "var(--accent)",
              borderTopWidth: "1px",
              borderStyle: "solid",
              borderColor: "var(--accent-foreground)",
              borderTopLeftRadius: "6px",
              opacity: "0.9",
            },
            tablet: { backgroundColor: "var(--primary)" },
            mobile: { opacity: "0.5" },
          },
        },
      },
    });

    expect(html).toContain(
      '<div class="block puck-dim puck-typo puck-block-root puck-rich-text puck-deco"',
    );
    expect(html).toContain("--bgc-d:var(--accent)");
    expect(html).toContain("--btw-d:1px");
    expect(html).toContain("--bs-d:solid");
    expect(html).toContain("--bc-d:var(--accent-foreground)");
    expect(html).toContain("--rtl-d:6px");
    expect(html).toContain("--op-d:0.9");
    expect(html).toContain("--bgc-t:var(--primary)");
    expect(html).toContain("--op-m:0.5");
  });

  it("drops a reset decoration property and the decoration class when nothing remains", () => {
    const propertyReset = renderText({
      text: "Decorated",
      styles: {
        base: {
          decoration: {
            desktop: { backgroundColor: "#101010", opacity: undefined },
            mobile: { opacity: "0.5" },
          },
        },
      },
    });

    expect(propertyReset).toContain("--bgc-d:#101010");
    expect(propertyReset).not.toContain("--op-d");
    expect(propertyReset).not.toContain("--bgc-m");
    expect(propertyReset).toContain("--op-m:0.5");

    const cleared = renderText({
      text: "Decorated",
      styles: {
        base: {
          decoration: { desktop: { backgroundColor: undefined } },
        },
      },
    });

    expect(cleared).toBe(
      '<div class="block puck-dim puck-typo puck-block-root puck-rich-text">Decorated</div>',
    );
  });

  it("leaves the default look untouched when no typography is configured", () => {
    const html = renderText({ text: "Default" });

    expect(html).toContain(">Default</div>");
    expect(html).not.toContain("style=");
    expect(html).not.toContain("color:");
    expect(html).not.toContain("text-align:");
  });

  it("publishes a plain value as a paragraph", async () => {
    expect(await renderPublicText("Hello")).toBe("<p>Hello</p>");
  });

  it("publishes an empty block without the canvas hint", async () => {
    // Puck skips the rich text wrapper for a falsy value, so an entirely empty
    // block publishes the container and nothing inside it.
    const container = await renderPublicContainer("");

    expect(container.innerHTML).toBe("");
    expect(container.innerHTML).not.toContain(RICH_TEXT_PLACEHOLDERS.text);
    expect(container.innerHTML).not.toContain("data-placeholder");
  });

  it("publishes an empty paragraph without the canvas hint", async () => {
    // The canvas keeps the caret's empty text block as an element; the
    // placeholder is a decoration on it, so the serialized page has neither
    // the hint nor its attributes.
    const innerHtml = await renderPublicText("<p></p>");

    expect(innerHtml).toBe("<p></p>");
    expect(innerHtml).not.toContain(RICH_TEXT_PLACEHOLDERS.text);
    expect(innerHtml).not.toContain("data-placeholder");
  });

  it("publishes stored formatting: bold and links survive", async () => {
    const innerHtml = await renderPublicText(
      '<p>Hello <strong>bold</strong> <a href="/blog/">link</a></p>',
    );

    expect(innerHtml).toBe(
      '<p>Hello <strong>bold</strong> <a href="/blog/">link</a></p>',
    );
  });

  it("exposes the shared rich text field and one styles field with the shared style groups", () => {
    const fields = config.components.Text.fields ?? {};

    expect(fields).toHaveProperty("text");
    expect(fields).toHaveProperty("styles");
    expect(fields).not.toHaveProperty("layout");
    expect(fields).not.toHaveProperty("size");
    expect(fields).not.toHaveProperty("spacing");
    expect(fields).not.toHaveProperty("typography");
    expect(fields).not.toHaveProperty("decoration");
    expect(fields).not.toHaveProperty("align");
    expect(fields).not.toHaveProperty("color");
    expect(fields.text).toBe(richTextFields.text);
  });

  it("shares the schema with the public render config", () => {
    expect(pageRenderConfig.components.Text?.fields?.text).toBe(
      richTextDescriptors.text,
    );
  });

  it("is registered in the page editor config", () => {
    expect(Object.keys(config.components)).toContain("Text");
  });
});

describe("rich text container stylesheet", () => {
  const rules = readPuckBaseRules();

  const rulesFor = (selector: string) =>
    rules.filter(
      (candidate) =>
        !candidate.media &&
        candidate.selector
          .split(",")
          .map((part) => part.trim())
          .includes(selector),
    );

  const declaration = (selector: string, property: string) => {
    for (const rule of rulesFor(selector)) {
      const value = declarations(rule).get(property);

      if (value !== undefined) return value;
    }

    throw new Error(`${selector} has no ${property} in puck-base.css`);
  };

  it("paints decoration on the div root through .puck-deco", () => {
    const cleanup = installPuckBaseStyles();
    const host = document.createElement("div");

    try {
      host.innerHTML = renderText({
        text: "Decorated",
        styles: {
          base: {
            decoration: {
              desktop: {
                backgroundColor: "rgb(16, 16, 16)",
                opacity: "0.9",
                borderTopWidth: "2px",
                borderStyle: "solid",
                borderColor: "rgb(0, 0, 0)",
                borderTopLeftRadius: "8px",
              },
            },
          },
        },
      });
      document.body.append(host);

      const root = host.querySelector("div") as HTMLElement;
      const style = window.getComputedStyle(root);

      expect(style.backgroundColor).toBe("rgb(16, 16, 16)");
      expect(style.opacity).toBe("0.9");
      expect(style.borderTopWidth).toBe("2px");
      expect(style.borderTopLeftRadius).toBe("8px");
    } finally {
      host.remove();
      cleanup();
    }
  });

  it("restores the list markers Tailwind's preflight removes", () => {
    expect(declaration(".puck-rich-text ul", "list-style-type")).toBe("disc");
    expect(declaration(".puck-rich-text ol", "list-style-type")).toBe(
      "decimal",
    );
  });

  it("keeps authored whitespace visible without the editor wrapper", () => {
    expect(declaration(".puck-rich-text", "white-space")).toBe("pre-wrap");
  });

  it("keeps an authored empty paragraph between paragraphs from collapsing", () => {
    expect(declaration(".puck-rich-text p:empty::before", "content")).toBe(
      '"\\00a0"',
    );

    const clearedIndex = rules.findIndex(
      (rule) =>
        !rule.media &&
        rule.selector ===
          ".puck-rich-text p:empty:only-child:not([data-placeholder])::before",
    );
    const emptyIndex = rules.findIndex(
      (rule) => !rule.media && rule.selector === ".puck-rich-text p:empty::before",
    );

    expect(clearedIndex).toBeGreaterThan(emptyIndex);
  });

  it("restores the list indent and gives lists the paragraph rhythm", () => {
    expect(declaration(".puck-rich-text ul", "padding-inline-start")).toBe(
      "1.5em",
    );
    expect(declaration(".puck-rich-text ul", "margin-top")).toBe("1em");
    // The indent and rhythm come from one rule shared by both list types.
    expect(
      rulesFor(".puck-rich-text ul").some((rule) =>
        rule.selector.includes(".puck-rich-text ol"),
      ),
    ).toBe(true);
  });

  it("gives a paragraph after a list the same gap it had before it", () => {
    // The paragraph rhythm covers p + p only; without this the paragraph
    // after a list sits flush against the last item.
    expect(declaration(".puck-rich-text ul + p", "margin-top")).toBe("1em");
    expect(declaration(".puck-rich-text ol + p", "margin-top")).toBe("1em");
  });

  it.each([
    ["h1", "2em"],
    ["h2", "1.5em"],
    ["h3", "1.25em"],
    ["h4", "1.125em"],
    ["h5", "1em"],
    ["h6", "0.875em"],
  ])("scales %s in em on the block's font", (tag, size) => {
    expect(declaration(`.puck-rich-text ${tag}`, "font-size")).toBe(size);
  });
});
