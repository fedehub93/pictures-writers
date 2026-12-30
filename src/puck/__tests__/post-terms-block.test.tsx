// @vitest-environment happy-dom
import type {
  CustomField,
  Field,
  Metadata,
  PuckContext,
} from "@puckeditor/core";
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("@puckeditor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@puckeditor/core")>();

  return {
    ...actual,
    createUsePuck: () => (selector: (state: unknown) => unknown) =>
      selector({
        appState: { ui: { viewports: { current: { width: 1280 } } } },
        data: { root: { props: {} } },
        selectedItem: { props: {} },
      }),
  };
});

vi.mock("@/puck/utils/with-accordion-field", () => ({
  withAccordionField: (
    _label: string,
    _icon: unknown,
    render: unknown,
  ) => ({ type: "custom", render }),
}));

import { BLOCK_DEFAULT_PROPS } from "../blocks/defaults";
import { POST_TERMS_DEFAULT_PROPS } from "../blocks/PostTerms/defaults";
import {
  config as pageEditorConfig,
  editorComponentConfigs,
} from "../config";
import { mergePropsWithDefaults } from "../lib/merge-props";
import { editorConfigForRegion } from "../region/editor-config";
import { renderConfigForRegion } from "../region/render-config";
import {
  pageRenderConfig,
  renderComponentConfigs,
} from "../render-config";
import { getTemplateEditorConfig } from "../template/editor-config";
import type { TemplatePostContext } from "../template/metadata";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

const POST_CONTEXT: TemplatePostContext = {
  tags: [
    { title: "Noir", slug: "noir" },
    { title: "Essay", slug: "essay" },
  ],
  categories: [
    { title: "Cinema", slug: "cinema" },
    { title: "Scrittura", slug: "scrittura" },
  ],
  authors: [],
};

function metadataWithPost(post: unknown): Metadata {
  return { template: { post } };
}

function postMetadata(context: TemplatePostContext = POST_CONTEXT): Metadata {
  return metadataWithPost(context);
}

function renderEditor(
  props: Record<string, unknown>,
  metadata: Metadata = postMetadata(),
) {
  const component = getTemplateEditorConfig("POST_DETAIL").components.PostTerms;
  const render = component.render as (
    props: Record<string, unknown>,
  ) => React.ReactNode;

  return renderToStaticMarkup(
    render({
      ...mergePropsWithDefaults(POST_TERMS_DEFAULT_PROPS, props),
      id: "post-terms",
      puck: { ...PUCK, metadata, isEditing: true },
    }),
  );
}

function renderPublic(
  props: Record<string, unknown>,
  metadata: Metadata = postMetadata(),
) {
  const render = renderComponentConfigs.PostTerms.render as (
    props: Record<string, unknown>,
  ) => React.ReactNode;

  return renderToStaticMarkup(
    render({
      ...props,
      id: "post-terms",
      puck: { ...PUCK, metadata, isEditing: false },
    }),
  );
}

let styleRoot: Root | null = null;
let styleContainer: HTMLDivElement | null = null;

afterEach(() => {
  act(() => {
    styleRoot?.unmount();
  });
  styleContainer?.remove();
  styleRoot = null;
  styleContainer = null;
});

function mountStylesField(field: Field, value: Record<string, unknown>) {
  styleContainer = document.createElement("div");
  document.body.appendChild(styleContainer);
  styleRoot = createRoot(styleContainer);

  const FieldComponent = (field as CustomField<Record<string, unknown>>)
    .render as unknown as ComponentType<Record<string, unknown>>;

  act(() => {
    styleRoot!.render(
      <FieldComponent
        field={field}
        name="styles"
        id="styles"
        value={value}
        onChange={vi.fn()}
      />,
    );
  });

  return styleContainer;
}

describe("PostTerms palette and fields", () => {
  it("is offered only in the POST_DETAIL template palette", () => {
    const postDetail = getTemplateEditorConfig("POST_DETAIL");

    expect(postDetail.components.PostTerms).toBeDefined();
    expect(postDetail.categories?.dynamic?.components).toContain("PostTerms");

    for (const pageType of [
      "PRODUCT_DETAIL",
      "POST_CATEGORY_ARCHIVE",
      "PRODUCT_CATEGORY_ARCHIVE",
    ] as const) {
      const config = getTemplateEditorConfig(pageType);
      expect(config.components.PostTerms, pageType).toBeUndefined();
      for (const category of Object.values(config.categories ?? {})) {
        expect(category.components, pageType).not.toContain("PostTerms");
      }
    }

    expect(pageEditorConfig.components.PostTerms).toBeUndefined();
    for (const category of Object.values(pageEditorConfig.categories ?? {})) {
      expect(category.components).not.toContain("PostTerms");
    }

    for (const region of ["HEADER", "FOOTER"] as const) {
      expect(editorConfigForRegion(region).components.PostTerms).toBeUndefined();
      expect(renderConfigForRegion(region).components.PostTerms).toBeUndefined();
      for (const category of Object.values(
        editorConfigForRegion(region).categories ?? {},
      )) {
        expect(category.components).not.toContain("PostTerms");
      }
    }
  });

  it("remains renderable on the public render path", () => {
    expect(pageRenderConfig.components.PostTerms).toBeDefined();
    expect(renderComponentConfigs.PostTerms).toBeDefined();
    expect(renderPublic({})).toContain("Noir");
  });

  it("declares the fields, defaults and shared style groups", () => {
    const postTerms = getTemplateEditorConfig("POST_DETAIL").components
      .PostTerms;

    expect(Object.keys(postTerms.fields ?? {})).toEqual([
      "taxonomy",
      "label",
      "showIcon",
      "styles",
      "animation",
    ]);
    for (const field of Object.values(postTerms.fields ?? {})) {
      expect(field.type).toBe("custom");
    }
    expect(postTerms.defaultProps).toBe(BLOCK_DEFAULT_PROPS.PostTerms);
    expect(postTerms.defaultProps).toBe(POST_TERMS_DEFAULT_PROPS);
    expect(POST_TERMS_DEFAULT_PROPS).toEqual({
      taxonomy: "tags",
      label: "Tags",
      showIcon: true,
    });
    expect(postTerms.inline).toBe(true);
    expect(editorComponentConfigs.PostTerms).toBeDefined();

    const host = mountStylesField(postTerms.fields?.styles as Field, {
      base: { layout: { desktop: { display: "flex" } } },
    });
    const rows = Array.from(
      host.querySelectorAll<HTMLElement>("[data-style-group]"),
    );

    expect(rows.map((row) => row.dataset.styleGroup)).toEqual([
      "layout",
      "size",
      "spacing",
      "typography",
      "decoration",
    ]);
    // Layout is display-only: display and CSS ID controls exist, while
    // container-only flex controls stay out even when display is flex.
    expect(host.querySelector("#display")).not.toBeNull();
    expect(host.querySelector("#direction")).toBeNull();
    expect(host.querySelector("#cssId")).not.toBeNull();
  });

  it("registers a Post terms element label and icon", async () => {
    const meta = await import("../editor/ui/view/element-meta");

    expect(meta.ELEMENT_LABELS.PostTerms).toBe("Post terms");
    expect(meta.ELEMENT_ICONS.PostTerms).toBeDefined();
  });
});

describe("PostTerms render", () => {
  it("renders the label row and linked Badge chips for tags by default", () => {
    const markup = renderPublic({});

    expect(markup).toContain(">Tags</h6>");
    expect(markup).toContain("mr-4 text-base font-bold leading-3");
    expect(markup).not.toContain("tags__title");
    expect(markup).not.toContain("border-y");
    expect(markup).not.toContain("mb-8");
    expect(markup).toContain("lucide-tag");
    expect(markup).toContain('href="/blog/noir"');
    expect(markup).toContain('href="/blog/essay"');
    expect(markup).toContain(">Noir<");
    expect(markup).toContain(">Essay<");
    expect(markup.indexOf("Noir")).toBeLessThan(markup.indexOf("Essay"));
    expect(markup).not.toContain('href="/blog/cinema"');
    expect(markup).toContain("rounded-full");
  });

  it("lists the post categories when the taxonomy is Categories", () => {
    const markup = renderPublic({ taxonomy: "categories", label: "Argomenti" });

    expect(markup).toContain(">Argomenti</h6>");
    expect(markup).toContain('href="/blog/cinema"');
    expect(markup).toContain('href="/blog/scrittura"');
    expect(markup).toContain(">Cinema<");
    expect(markup.indexOf("Cinema")).toBeLessThan(markup.indexOf("Scrittura"));
    expect(markup).not.toContain('href="/blog/noir"');
  });

  it("hides the label row when the label is empty", () => {
    const markup = renderPublic({ label: "" });

    expect(markup).toContain('href="/blog/noir"');
    expect(markup).not.toContain("mr-4 text-base font-bold leading-3");
    expect(markup).not.toContain(">Tags</h6>");
    expect(markup).not.toContain("lucide-tag");
  });

  it("hides the icon when the show-icon toggle is off", () => {
    const withIcon = renderPublic({ showIcon: true });
    const withoutIcon = renderPublic({ showIcon: false });

    expect(withIcon).toContain("lucide-tag");
    expect(withoutIcon).not.toContain("lucide-tag");
    expect(withoutIcon).toContain(">Tags</h6>");
  });

  it("renders nothing publicly when the chosen taxonomy is empty", () => {
    expect(renderPublic({}, metadataWithPost({ tags: [], categories: POST_CONTEXT.categories }))).toBe("");
    expect(
      renderPublic(
        { taxonomy: "categories" },
        metadataWithPost({ tags: POST_CONTEXT.tags, categories: [] }),
      ),
    ).toBe("");
  });

  it("degrades malformed or missing metadata to empty publicly without throwing", () => {
    expect(renderPublic({}, {})).toBe("");
    expect(renderPublic({}, metadataWithPost(null))).toBe("");
    expect(renderPublic({}, metadataWithPost("not an object"))).toBe("");
    expect(renderPublic({}, metadataWithPost({ tags: "bad", categories: 5 }))).toBe("");
    expect(
      renderPublic(
        {},
        metadataWithPost({
          tags: [
            { title: "Noir", slug: "noir" },
            { title: 2, slug: "bad" },
            { title: "", slug: "empty-title" },
            { title: "Blank slug", slug: "   " },
            null,
          ],
          categories: "bad",
        }),
      ),
    ).toContain('href="/blog/noir"');
    expect(renderPublic({}, metadataWithPost({
      tags: [{ title: "", slug: "empty-title" }, { title: "Blank slug", slug: "  " }],
      categories: [],
    }))).toBe("");
  });

  it("keeps a selectable marker in the canvas when the list is empty or malformed", () => {
    const empty = renderEditor({}, metadataWithPost({ tags: [], categories: [] }));
    const malformed = renderEditor({}, metadataWithPost({ tags: null }));

    for (const markup of [empty, malformed]) {
      expect(markup).toContain("Post terms");
      expect(markup).toContain("puck-block-root");
      expect(markup).not.toContain("mr-4 text-base font-bold leading-3");
      expect(markup).not.toContain(">Tags</h6>");
    }
  });

  it("renders the same markup in the editor and public configs", () => {
    const props = {
      taxonomy: "tags" as const,
      label: "Tags",
      showIcon: true,
      styles: {
        base: {
          layout: { cssId: "post-terms-id" },
          size: { desktop: { width: "100%" } },
          spacing: { desktop: { marginTop: "12px" } },
          typography: {
            desktop: { fontSize: "14px", textTransform: "uppercase" as const },
          },
          decoration: { desktop: { backgroundColor: "var(--accent)" } },
        },
      },
      animation: { preset: "bounce" as const },
    };

    const editor = renderEditor(props);
    const publicMarkup = renderPublic(props);

    expect(editor).toBe(publicMarkup);
    expect(editor).toContain('id="post-terms-id"');
    expect(editor).toContain("puck-anim-bounce");
    expect(editor).toContain("--mt-d:12px");
    expect(editor).toContain("--tt-d:uppercase");
    expect(editor.match(/puck-block-root/g)).toHaveLength(1);
  });

  it("escapes hostile term titles", () => {
    const hostile = `<img src=x onerror="alert(1)"> <script>alert(2)</script>`;
    const context: TemplatePostContext = {
      tags: [{ title: hostile, slug: "hostile" }],
      categories: [],
      authors: [],
    };
    const publicMarkup = renderPublic({}, metadataWithPost(context));
    const canvas = renderEditor({}, metadataWithPost(context));

    for (const markup of [publicMarkup, canvas]) {
      expect(markup).not.toContain("<img src=x");
      expect(markup).not.toContain("<script>alert(2)</script>");
      expect(markup).toContain("&lt;img src=x");
      expect(markup).toContain("&lt;script&gt;alert(2)&lt;/script&gt;");
    }
  });
});
