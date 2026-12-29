// @vitest-environment happy-dom
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import type { DynamicPickerSource } from "@/shared/lib/dynamic-picker";

import { editorComponentConfigs } from "../config";
import { gateEditorConfig } from "../editor/text-edit-mode/text-edit-gate";
import {
  DynamicTokenChip,
  withDynamicTokenChipExtension,
} from "../fields/dynamic-values/dynamic-token-decoration";
import { DynamicRichTextControl } from "../fields/dynamic-values/rich-text-control";
import type { DynamicPickerMetadata } from "../fields/dynamic-values/metadata";
import { createRichTextExtensions } from "../fields/rich-text/extensions";
import { richTextDescriptors } from "../fields/rich-text/presets";
import { PuckMetadataProvider } from "../metadata-context";
import { templateEditorConfig } from "../template/editor-config";

const SOURCES: DynamicPickerSource[] = [
  {
    key: "post.title",
    label: "Title",
    group: "Post",
    category: "text",
    preview: "The Shining",
  },
  {
    key: "settings.siteName",
    label: "Site name",
    group: "Site",
    category: "text",
    preview: "Pictures Writers",
  },
  {
    key: "post.cover",
    label: "Cover image",
    group: "Post",
    category: "image",
    preview: "/media/cover.jpg",
  },
];

const METADATA: DynamicPickerMetadata = {
  dynamicValues: { sources: SOURCES },
};

const editors: Editor[] = [];
const roots: Root[] = [];
const hosts: HTMLElement[] = [];

function createEditor(content: string) {
  const editor = new Editor({
    extensions: [
      StarterKit.configure({ link: false }),
      ...createRichTextExtensions("Add a heading"),
      DynamicTokenChip,
    ],
    content,
  });
  editors.push(editor);
  return editor;
}

function mount(node: ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);

  act(() => {
    root.render(
      <PuckMetadataProvider value={METADATA}>{node}</PuckMetadataProvider>,
    );
  });

  hosts.push(host);
  return host;
}

function click(element: Element | null | undefined) {
  expect(element).toBeTruthy();
  act(() => {
    element!.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

function commandItem(text: string) {
  return Array.from(document.querySelectorAll<HTMLElement>("[cmdk-item]")).find(
    (item) => item.textContent?.includes(text),
  );
}

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  for (const editor of editors.splice(0)) editor.destroy();
  for (const host of hosts.splice(0)) host.remove();
  document.body.innerHTML = "";
});

describe("Content field token decoration", () => {
  it("renders tokens as chips through a view-only decoration and keeps plain text stored", () => {
    const editor = createEditor(
      '<p><strong><mark style="background-color: #ef4444"><a href="https://example.com/">{{ post.title }}</a></mark></strong></p>',
    );

    const stored = editor.getHTML();
    expect(stored).toContain("{{ post.title }}");
    expect(stored).toContain("<strong>");
    expect(stored).toContain("<mark");
    expect(stored).toContain('href="https://example.com/"');
    expect(stored).not.toContain("puck-dynamic-token");
    expect(stored).not.toContain("data-dynamic-token");

    const chip = editor.view.dom.querySelector<HTMLElement>(
      '[data-dynamic-token="post.title"]',
    );
    expect(chip).not.toBeNull();
    expect(chip!.classList.contains("puck-dynamic-token")).toBe(true);
    expect(chip!.textContent).toBe("{{ post.title }}");
    expect(chip!.closest("strong")).not.toBeNull();
    expect(chip!.closest("a")?.getAttribute("href")).toBe(
      "https://example.com/",
    );
  });

  it("decorates a token typed as plain text without changing the document", () => {
    const editor = createEditor("<p>Read</p>");

    act(() => {
      editor.commands.setTextSelection(5);
      editor.commands.insertContent("{{ post.title }}");
    });

    expect(editor.getHTML()).toBe("<p>Read{{ post.title }}</p>");
    expect(
      editor.view.dom.querySelector('[data-dynamic-token="post.title"]'),
    ).not.toBeNull();
  });

  it("adds the decoration to the editor field descriptor only, never the shared schema", () => {
    const headingField = richTextDescriptors.heading;
    const next = withDynamicTokenChipExtension(headingField);

    expect(next).not.toBe(headingField);
    expect(headingField.tiptap?.extensions).not.toContain(DynamicTokenChip);

    const editorConfig = gateEditorConfig(templateEditorConfig);
    const headingText = editorConfig.components.Heading.fields?.text as {
      tiptap?: { extensions?: unknown[] };
    };
    const textText = editorConfig.components.Text.fields?.text as {
      tiptap?: { extensions?: unknown[] };
    };

    expect(headingText.tiptap?.extensions).toContain(DynamicTokenChip);
    expect(textText.tiptap?.extensions).toContain(DynamicTokenChip);

    const sharedHeading = editorComponentConfigs.Heading.fields?.text as {
      tiptap?: { extensions?: unknown[] };
    };
    expect(sharedHeading.tiptap?.extensions).not.toContain(DynamicTokenChip);
  });
});

describe("canvas inline dynamic control", () => {
  it("inserts a plain-text token from the toolbar button", () => {
    const editor = createEditor("<p>Read</p>");
    const view = mount(<DynamicRichTextControl editor={editor} />);

    act(() => {
      editor.commands.setTextSelection(5);
    });
    click(view.querySelector<HTMLButtonElement>('button[title="Dynamic value"]'));
    expect(commandItem("Title")).toBeDefined();
    expect(commandItem("Cover image")).toBeUndefined();

    click(commandItem("Title"));

    expect(editor.getHTML()).toBe("<p>Read{{ post.title }}</p>");
    expect(
      editor.view.dom.querySelector('[data-dynamic-token="post.title"]'),
    ).not.toBeNull();
  });

  it("opens the same popover from the {{ typeahead and replaces it at the caret", () => {
    const editor = createEditor("<p>Read</p>");
    const view = mount(<DynamicRichTextControl editor={editor} />);

    act(() => {
      editor.commands.setTextSelection(5);
      editor.commands.insertContent("{{");
    });

    expect(document.querySelector("[cmdk-root]")).not.toBeNull();
    expect(commandItem("Title")).toBeDefined();

    click(commandItem("Title"));

    expect(editor.getHTML()).toBe("<p>Read{{ post.title }}</p>");
    expect(document.querySelector("[cmdk-root]")).toBeNull();
    expect(view.querySelector('button[title="Dynamic value"]')).not.toBeNull();
  });

  it("does not open the typeahead when the caret is inside a closed token", () => {
    const editor = createEditor("<p>Read {{ post.title }} now</p>");
    const view = mount(<DynamicRichTextControl editor={editor} />);

    act(() => {
      editor.commands.setTextSelection(15);
    });

    expect(document.querySelector("[cmdk-root]")).toBeNull();
    expect(view.querySelector('button[title="Dynamic value"]')).not.toBeNull();
  });

  it("keeps tokens plain text while marks can still style them", () => {
    const editor = createEditor("<p>{{ post.title }}</p>");

    act(() => {
      editor.commands.selectAll();
      editor.commands.toggleBold();
    });

    expect(editor.getHTML()).toContain(
      "<strong>{{ post.title }}</strong>",
    );
    expect(editor.getHTML()).not.toContain("puck-dynamic-token");
    expect(
      editor.view.dom.querySelector('[data-dynamic-token="post.title"]')
        ?.closest("strong"),
    ).not.toBeNull();
  });
});
