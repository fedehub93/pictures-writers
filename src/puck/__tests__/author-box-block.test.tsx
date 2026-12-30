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

vi.mock("next/image", async () => {
  const React = await import("react");

  return {
    default: function MockNextImage(props: Record<string, unknown>) {
      return React.createElement("img", {
        src: props.src,
        alt: props.alt,
        width: props.width,
        height: props.height,
        className: props.className,
        style: props.style,
        "data-quality": props.quality,
      });
    },
  };
});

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
import { AUTHOR_BOX_DEFAULT_PROPS } from "../blocks/AuthorBox/defaults";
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
  tags: [],
  categories: [],
  authors: [
    {
      firstName: "Ada",
      lastName: "Lovelace",
      bio: "First editorial biography",
      imageUrl: "/media/ada.jpg",
    },
    {
      firstName: "Grace",
      lastName: "Hopper",
      bio: "Second editorial biography",
      imageUrl: "/media/grace.jpg",
    },
  ],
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
  const component = getTemplateEditorConfig("POST_DETAIL").components.AuthorBox;
  const render = component.render as (
    props: Record<string, unknown>,
  ) => React.ReactNode;

  return renderToStaticMarkup(
    render({
      ...mergePropsWithDefaults(AUTHOR_BOX_DEFAULT_PROPS, props),
      id: "author-box",
      puck: { ...PUCK, metadata, isEditing: true },
    }),
  );
}

function renderPublic(
  props: Record<string, unknown>,
  metadata: Metadata = postMetadata(),
) {
  const render = renderComponentConfigs.AuthorBox.render as (
    props: Record<string, unknown>,
  ) => React.ReactNode;

  return renderToStaticMarkup(
    render({
      ...props,
      id: "author-box",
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

describe("AuthorBox palette and fields", () => {
  it("is offered only in the POST_DETAIL template palette", () => {
    const postDetail = getTemplateEditorConfig("POST_DETAIL");

    expect(postDetail.components.AuthorBox).toBeDefined();
    expect(postDetail.categories?.dynamic?.components).toContain("AuthorBox");

    for (const pageType of [
      "PRODUCT_DETAIL",
      "POST_CATEGORY_ARCHIVE",
      "PRODUCT_CATEGORY_ARCHIVE",
    ] as const) {
      const config = getTemplateEditorConfig(pageType);
      expect(config.components.AuthorBox, pageType).toBeUndefined();
      for (const category of Object.values(config.categories ?? {})) {
        expect(category.components, pageType).not.toContain("AuthorBox");
      }
    }

    expect(pageEditorConfig.components.AuthorBox).toBeUndefined();
    for (const category of Object.values(pageEditorConfig.categories ?? {})) {
      expect(category.components).not.toContain("AuthorBox");
    }

    for (const region of ["HEADER", "FOOTER"] as const) {
      expect(editorConfigForRegion(region).components.AuthorBox).toBeUndefined();
      expect(renderConfigForRegion(region).components.AuthorBox).toBeUndefined();
      for (const category of Object.values(
        editorConfigForRegion(region).categories ?? {},
      )) {
        expect(category.components).not.toContain("AuthorBox");
      }
    }
  });

  it("remains renderable on the public render path", () => {
    expect(pageRenderConfig.components.AuthorBox).toBeDefined();
    expect(renderComponentConfigs.AuthorBox).toBeDefined();
    expect(renderPublic({})).toContain("Ada Lovelace");
  });

  it("declares the fields, defaults and shared style groups", () => {
    const authorBox =
      getTemplateEditorConfig("POST_DETAIL").components.AuthorBox;

    expect(Object.keys(authorBox.fields ?? {})).toEqual([
      "label",
      "showAvatar",
      "showBio",
      "avatarLayout",
      "styles",
      "animation",
    ]);
    for (const field of Object.values(authorBox.fields ?? {})) {
      expect(field.type).toBe("custom");
    }
    expect(authorBox.defaultProps).toEqual({
      label: "",
      showAvatar: true,
      showBio: true,
      avatarLayout: "avatar-left",
    });
    expect(AUTHOR_BOX_DEFAULT_PROPS).toEqual({
      label: "",
      showAvatar: true,
      showBio: true,
      avatarLayout: "avatar-left",
    });
    expect(BLOCK_DEFAULT_PROPS.AuthorBox).toBeDefined();
    expect(authorBox.inline).toBe(true);
    expect(editorComponentConfigs.AuthorBox).toBeDefined();

    const host = mountStylesField(authorBox.fields?.styles as Field, {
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
    expect(host.querySelector("#display")).not.toBeNull();
    expect(host.querySelector("#direction")).toBeNull();
    expect(host.querySelector("#cssId")).not.toBeNull();
  });

  it("registers an Author box element label and icon", async () => {
    const meta = await import("../editor/ui/view/element-meta");

    expect(meta.ELEMENT_LABELS.AuthorBox).toBe("Author box");
    expect(meta.ELEMENT_ICONS.AuthorBox).toBeDefined();
  });
});

describe("AuthorBox render", () => {
  it("renders the legacy single-author look with the singular heading", () => {
    const markup = renderPublic(
      {},
      metadataWithPost({
        ...POST_CONTEXT,
        authors: [POST_CONTEXT.authors[0]],
      }),
    );

    expect(markup).toContain("Autore dell&#x27;articolo");
    expect(markup).not.toContain("Autori dell&#x27;articolo");
    expect(markup).toContain(
      'class="puck-author-box-heading text-xl font-extrabold uppercase"',
    );
    expect(markup).toContain("puck-author-box-author");
    expect(markup).toContain("md:flex-row");
    expect(markup).toContain("w-40");
    expect(markup).toContain("min-w-40");
    expect(markup).toContain("grayscale");
    expect(markup).toContain("border-4");
    expect(markup).toContain("aspect-square");
    expect(markup).toContain("rounded-full");
    expect(markup).toContain("overflow-hidden");
    expect(markup).toContain('src="/media/ada.jpg"');
    expect(markup).toContain('alt="Profile image"');
    expect(markup).toContain('width="400"');
    expect(markup).toContain('height="400"');
    expect(markup).toContain('data-quality="75"');
    expect(markup).toContain("Ada Lovelace");
    expect(markup).toContain("First editorial biography");
    expect(markup).not.toContain("Grace Hopper");
    expect(markup).not.toContain("author__social");
    expect(markup).not.toContain("twitter");
    expect(markup).not.toContain("linkedin");
  });

  it("renders every author in editorial order with the plural heading", () => {
    const markup = renderPublic({});

    expect(markup).toContain("Autori dell&#x27;articolo");
    expect(markup).not.toContain("Autore dell&#x27;articolo");
    expect(markup).toContain("Ada Lovelace");
    expect(markup).toContain("Grace Hopper");
    expect(markup).toContain("First editorial biography");
    expect(markup).toContain("Second editorial biography");
    expect(markup.indexOf("Ada Lovelace")).toBeLessThan(
      markup.indexOf("Grace Hopper"),
    );
  });

  it("replaces the automatic heading when the override is non-empty", () => {
    const markup = renderPublic({ label: "Chi scrive" });

    expect(markup).toContain("Chi scrive");
    expect(markup).not.toContain("Autori dell&#x27;articolo");
    expect(markup).not.toContain("Autore dell&#x27;articolo");
  });

  it("keeps the automatic heading when the override is only whitespace", () => {
    const markup = renderPublic(
      { label: "   " },
      metadataWithPost({
        ...POST_CONTEXT,
        authors: [POST_CONTEXT.authors[0]],
      }),
    );

    expect(markup).toContain("Autore dell&#x27;articolo");
  });

  it("omits the avatar when the show-avatar toggle is off", () => {
    const markup = renderPublic({ showAvatar: false });

    expect(markup).not.toContain("<img");
    expect(markup).not.toContain("/media/ada.jpg");
    expect(markup).not.toContain("/media/grace.jpg");
    expect(markup).toContain("Ada Lovelace");
    expect(markup).toContain("First editorial biography");
  });

  it("omits the biography when the show-biography toggle is off", () => {
    const markup = renderPublic({ showBio: false });

    expect(markup).toContain('src="/media/ada.jpg"');
    expect(markup).toContain("Ada Lovelace");
    expect(markup).not.toContain("puck-author-box-bio");
    expect(markup).not.toContain("First editorial biography");
    expect(markup).not.toContain("Second editorial biography");
  });

  it("omits missing avatars and biographies without empty frames or paragraphs", () => {
    const markup = renderPublic(
      {},
      metadataWithPost({
        tags: [],
        categories: [],
        authors: [
          {
            firstName: "No",
            lastName: "Avatar",
            bio: "Has biography",
            imageUrl: null,
          },
          {
            firstName: "No",
            lastName: "Bio",
            bio: null,
            imageUrl: "/media/bio.jpg",
          },
          {
            firstName: "Blank",
            lastName: "Fields",
            bio: "   ",
            imageUrl: "   ",
          },
        ],
      }),
    );

    expect(markup).toContain("No Avatar");
    expect(markup).toContain("Has biography");
    expect(markup).toContain('src="/media/bio.jpg"');
    expect(markup).not.toContain("/media/avatar.jpg");
    expect(markup).not.toContain("puck-author-box-bio\"></p>");
    expect(markup.match(/<img/g)).toHaveLength(1);
    expect(markup.match(/puck-author-box-bio/g)).toHaveLength(1);
  });

  it("switches the per-author layout between avatar left and avatar top", () => {
    const left = renderPublic({});
    const top = renderPublic({ avatarLayout: "avatar-top" });

    expect(left).toContain("puck-author-box-author");
    expect(left).toContain("md:flex-row");
    expect(top).toContain("puck-author-box-author");
    expect(top).not.toContain("md:flex-row");
  });

  it("exposes the heading hook and authored text-transform variables for the stylesheet default", () => {
    const defaultMarkup = renderPublic({});
    const transformed = renderPublic({
      styles: {
        base: {
          typography: {
            desktop: {
              textTransform: "lowercase",
            },
          },
        },
      },
    });

    expect(defaultMarkup).toContain("puck-author-box-heading");
    expect(defaultMarkup).toContain("puck-author-box-root--inherit-transform");
    expect(transformed).toContain("--tt-d:lowercase");
    expect(transformed).toContain("puck-author-box-heading");
    expect(transformed).not.toContain("puck-author-box-root--inherit-transform");
  });

  it("renders nothing publicly when there are no authors or metadata is malformed", () => {
    expect(renderPublic({}, metadataWithPost({ authors: [] }))).toBe("");
    expect(
      renderPublic({}, metadataWithPost({ authors: "bad" })),
    ).toBe("");
    expect(renderPublic({}, {})).toBe("");
    expect(renderPublic({}, metadataWithPost(null))).toBe("");
    expect(renderPublic({}, metadataWithPost("not an object"))).toBe("");
    expect(
      renderPublic(
        {},
        metadataWithPost({
          authors: [
            null,
            "bad",
            { firstName: 2, lastName: "Bad", bio: null, imageUrl: null },
            { firstName: "", lastName: "   ", bio: null, imageUrl: null },
          ],
        }),
      ),
    ).toBe("");
  });

  it("drops malformed author entries and keeps authors without names but with a profile", () => {
    const markup = renderPublic(
      {},
      metadataWithPost({
        authors: [
          {
            firstName: "Ada",
            lastName: "Lovelace",
            bio: "Valid biography",
            imageUrl: null,
          },
          { firstName: "Bad", lastName: 2, bio: "Bad", imageUrl: null },
          {
            firstName: null,
            lastName: null,
            bio: "Nameless biography",
            imageUrl: "/media/nameless.jpg",
          },
          {
            firstName: "Grace",
            lastName: "Hopper",
            bio: "Second biography",
            imageUrl: "/media/grace.jpg",
          },
        ],
      }),
    );

    expect(markup).toContain("Ada Lovelace");
    expect(markup).toContain("Grace Hopper");
    expect(markup).toContain("Nameless biography");
    expect(markup).toContain('src="/media/nameless.jpg"');
    expect(markup).not.toContain("Bad");
  });

  it("keeps a selectable marker in the canvas when there are no authors or metadata is malformed", () => {
    const empty = renderEditor({}, metadataWithPost({ authors: [] }));
    const malformed = renderEditor({}, metadataWithPost({ authors: "bad" }));

    for (const markup of [empty, malformed]) {
      expect(markup).toContain("Author box");
      expect(markup).toContain("puck-block-root");
      expect(markup).not.toContain("Autore dell&#x27;articolo");
      expect(markup).not.toContain("Autori dell&#x27;articolo");
    }
  });

  it("renders the same markup in the editor and public configs", () => {
    const props = {
      label: "",
      showAvatar: true,
      showBio: true,
      avatarLayout: "avatar-top" as const,
      styles: {
        base: {
          layout: { cssId: "author-box-id" },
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
    expect(editor).toContain('id="author-box-id"');
    expect(editor).toContain("puck-anim-bounce");
    expect(editor).toContain("--mt-d:12px");
    expect(editor).toContain("--tt-d:uppercase");
    expect(editor.match(/puck-block-root/g)).toHaveLength(1);
  });

  it("escapes hostile author names and biographies", () => {
    const hostile = `<img src=x onerror="alert(1)"> <script>alert(2)</script>`;
    const context: TemplatePostContext = {
      tags: [],
      categories: [],
      authors: [
        {
          firstName: hostile,
          lastName: hostile,
          bio: hostile,
          imageUrl: null,
        },
      ],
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
