// @vitest-environment happy-dom
import type { PuckContext, SlotComponent } from "@puckeditor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const warningPuckMock = vi.hoisted(() => ({
  state: {
    selectedItem: null as {
      type: string;
      props: Record<string, unknown>;
    } | null,
    dispatch: vi.fn(),
    getSelectorForId: vi.fn(() => ({
      zone: "root:default-zone",
      index: 0,
    })),
    appState: { ui: { viewports: { current: { width: 1280 } } } },
  },
}));

vi.mock("@puckeditor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@puckeditor/core")>();

  return {
    ...actual,
    createUsePuck: () => (selector: (state: unknown) => unknown) =>
      selector(warningPuckMock.state),
    useGetPuck: () => () => warningPuckMock.state,
  };
});

vi.mock("@/puck/fields/link/ui/view/link-view", async () => {
  const React = await import("react");

  return {
    LinkView: () =>
      React.createElement("div", { "data-link-view": "" }),
  };
});

import { renderButtonBlock } from "../blocks/Button/render";
import { ContainerLinkEditor } from "../blocks/Container/ui/container-link-editor";
import { CONTAINER_DEFAULT_PROPS } from "../blocks/defaults";
import { editorComponentConfigs } from "../config";
import type { LinkProps } from "../fields/link/types";
import { mergePropsWithDefaults } from "../lib/merge-props";
import { PuckRender, renderComponentConfigs } from "../render-config";

const PUBLIC_PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

const CANVAS_PUCK: PuckContext = {
  ...PUBLIC_PUCK,
  isEditing: true,
};

const EXTERNAL_LINK: LinkProps = {
  type: "external",
  url: "https://example.com/",
};

const ANCHORED_STYLES = {
  base: {
    layout: {
      htmlTag: "a" as const,
    },
  },
};

function linkedAnchorContainer(items: unknown[]) {
  return {
    styles: ANCHORED_STYLES,
    link: EXTERNAL_LINK,
    items,
  };
}

/**
 * Render the inline link section the Layout group mounts under HTML tag `a`.
 * The Container's fields are read from the selected item in the editor panel,
 * so this is the panel seam the warning is visible at.
 */
function renderLinkEditor(props: Record<string, unknown>): string {
  warningPuckMock.state.selectedItem = {
    type: "Container",
    props: {
      id: "container",
      styles: ANCHORED_STYLES,
      link: EXTERNAL_LINK,
      items: [],
      ...props,
    },
  };

  return renderToStaticMarkup(<ContainerLinkEditor />);
}

function hasWarning(props: Record<string, unknown>) {
  return renderLinkEditor(props).includes("data-puck-nested-link-warning");
}

function renderWarning(props: Record<string, unknown>) {
  const html = renderLinkEditor(props);

  expect(html, "the nested-link warning is missing").toContain(
    "data-puck-nested-link-warning",
  );

  return html;
}

function block(type: string, props: Record<string, unknown> = {}) {
  return { type, props: { id: `${type}-child`, ...props } };
}

const LINKED_BUTTON = block("Button", {
  button: { link: { ...EXTERNAL_LINK, label: "Inner link" } },
});

describe("the nested-link warning in the Container panel", () => {
  it("warns for a linked anchored Container with a linked descendant", () => {
    const props = linkedAnchorContainer([LINKED_BUTTON]);
    const html = renderWarning(props);

    expect(html).toContain('role="alert"');
    expect(html).toContain("Nested link");
    expect(html.toLowerCase()).toContain("link inside a linked container");
    expect(html.toLowerCase()).toContain("nested link");
  });

  it("does not warn for a clean linked anchored Container", () => {
    const props = linkedAnchorContainer([
      block("Heading", { text: "<p>Badge</p>", level: "h2" }),
      block("Icon", { icon: { name: "circle-chevron-down" } }),
      block("Text", { text: "<p>No links here.</p>" }),
    ]);

    expect(hasWarning(props)).toBe(false);
    expect(renderLinkEditor(props)).toContain("data-link-view");
  });

  it("does not warn when the Container has no resolvable link", () => {
    for (const [name, link] of [
      ["missing", undefined],
      ["empty external", { type: "external", url: "" }],
      ["empty entity target", { type: "page", pageId: "  " }],
      ["malformed", "not-a-link"],
    ] as const) {
      expect(
        hasWarning({
          styles: ANCHORED_STYLES,
          link,
          items: [LINKED_BUTTON],
        }),
        `${name} must not warn`,
      ).toBe(false);
    }
  });

  it("warns for an entity Smart link on the anchored Container", () => {
    const html = renderWarning({
      styles: ANCHORED_STYLES,
      link: { type: "page", pageId: "root-1", label: "About" },
      items: [LINKED_BUTTON],
    });

    expect(html).toContain('role="alert"');
    expect(html.toLowerCase()).toContain("nested link");
  });

  it("does not warn when the tag is not an anchor", () => {
    for (const htmlTag of [undefined, "default", "div", "section", "nav"]) {
      expect(
        hasWarning({
          styles: {
            base: {
              layout: htmlTag === undefined ? {} : { htmlTag },
            },
          },
          link: EXTERNAL_LINK,
          items: [LINKED_BUTTON],
        }),
        `tag ${String(htmlTag)} must not warn`,
      ).toBe(false);
    }
  });

  it("keeps the warning non-blocking and free of controls", () => {
    const html = renderWarning(linkedAnchorContainer([LINKED_BUTTON]));

    expect(html).not.toContain("<button");
    expect(html).not.toContain("<input");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("disabled");
  });
});

describe("nested-link descendant detection", () => {
  const anchoredCases: [string, Record<string, unknown>][] = [
    [
      "Button with a link",
      block("Button", { button: { link: EXTERNAL_LINK } }),
    ],
    [
      "Button with an entity Smart link",
      block("Button", {
        button: {
          link: { type: "page", pageId: "root-1", label: "About" },
        },
      }),
    ],
    [
      "Image with an href",
      block("Image", { image: { src: "/cover.png", href: "/blog/" } }),
    ],
    [
      "Link list with a link",
      block("LinkList", {
        content: { links: [{ link: { label: "Blog", href: "/blog/" } }] },
      }),
    ],
    [
      "Copyright with a link",
      block("Copyright", {
        content: { links: [{ link: { label: "Privacy", href: "/privacy/" } }] },
      }),
    ],
    [
      "Navbar link item",
      block("NavbarBlock", {
        content: {
          items: [
            {
              type: "link",
              label: "Blog",
              link: { type: "external", url: "/blog/" },
            },
          ],
        },
      }),
    ],
    [
      "Navbar card",
      block("NavbarBlock", {
        content: {
          items: [
            {
              type: "card",
              label: "",
              link: { type: "external", url: "/card/" },
            },
          ],
        },
      }),
    ],
    [
      "Navbar CTA",
      block("NavbarBlock", {
        content: {
          items: [
            {
              type: "cta",
              label: "Contatti",
              link: { type: "external", url: "/contatti/" },
            },
          ],
        },
      }),
    ],
    [
      "Navbar column child",
      block("NavbarBlock", {
        content: {
          items: [
            {
              type: "column",
              label: "Risorse",
              items: [
                {
                  label: "Guide",
                  link: { type: "external", url: "/guide/" },
                },
              ],
            },
          ],
        },
      }),
    ],
    ["LatestPosts collection cards", block("LatestPosts", { content: {} })],
    [
      "Heading rich-text inline link",
      block("Heading", {
        level: "h2",
        text: '<p>Read <a href="/more/">more</a></p>',
      }),
    ],
    [
      "Text rich-text inline link",
      block("Text", {
        text: '<p>Read <a href="https://example.com/">more</a></p>',
      }),
    ],
    [
      "Heading JSON inline link",
      block("Heading", {
        level: "h2",
        text: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [
                {
                  type: "text",
                  text: "More",
                  marks: [{ type: "link", attrs: { href: "/more/" } }],
                },
              ],
            },
          ],
        },
      }),
    ],
    [
      "anchored nested Container",
      block("Container", {
        styles: ANCHORED_STYLES,
        link: EXTERNAL_LINK,
        items: [],
      }),
    ],
    [
      "non-anchored nested Container wrapping a linked Button",
      block("Container", {
        styles: { base: { layout: {} } },
        items: [LINKED_BUTTON],
      }),
    ],
  ];

  it.each(anchoredCases)("detects %s", (_name, item) => {
    expect(hasWarning(linkedAnchorContainer([item]))).toBe(true);
  });

  const cleanCases: [string, Record<string, unknown>][] = [
    [
      "Button with an empty link",
      block("Button", {
        button: { link: { type: "external", url: "", label: "Inner link" } },
      }),
    ],
    [
      "Button with an empty entity target",
      block("Button", {
        button: { link: { type: "page", pageId: "", label: "Page" } },
      }),
    ],
    ["Image without an href", block("Image", { image: { src: "/cover.png" } })],
    [
      "Link list with an unresolved link",
      block("LinkList", {
        content: { links: [{ link: { type: "external", url: "" } }] },
      }),
    ],
    [
      "Copyright without links",
      block("Copyright", { content: { links: [] } }),
    ],
    [
      "Navbar with empty links",
      block("NavbarBlock", {
        content: {
          items: [
            {
              type: "link",
              label: "Link",
              link: { type: "external", url: "" },
            },
          ],
        },
      }),
    ],
    [
      "Navbar column with empty links",
      block("NavbarBlock", {
        content: {
          items: [
            {
              type: "column",
              label: "Column",
              items: [
                {
                  label: "Child",
                  link: { type: "external", url: "" },
                },
              ],
            },
          ],
        },
      }),
    ],
    [
      "Heading with an unsafe rich-text link",
      block("Heading", {
        level: "h2",
        text: '<p><a href="javascript:alert(1)">Unsafe</a></p>',
      }),
    ],
    [
      "Text without inline links",
      block("Text", { text: "<p>Plain text</p>" }),
    ],
    [
      "non-anchored nested Container with a link ignored",
      block("Container", {
        styles: { base: { layout: { htmlTag: "section" } } },
        link: EXTERNAL_LINK,
        items: [],
      }),
    ],
    ["Icon", block("Icon", { icon: { name: "star" } })],
    [
      "Form",
      block("Form", {
        form: { id: "", content: null, gtmEventName: "" },
      }),
    ],
    [
      "Reviews",
      block("Reviews", { content: { limit: 3 } }),
    ],
  ];

  it.each(cleanCases)("does not flag %s", (_name, item) => {
    expect(hasWarning(linkedAnchorContainer([item]))).toBe(false);
  });

  it("finds a linked descendant nested inside another block's slot", () => {
    const topBar = block("TopBar", {
      content: [
        block("Container", {
          styles: { base: { layout: {} } },
          items: [LINKED_BUTTON],
        }),
      ],
    });

    expect(hasWarning(linkedAnchorContainer([topBar]))).toBe(true);
  });
});

describe("the nested-link warning is editor-only", () => {
  const NESTED_COMPOSITION = {
    root: { props: {} },
    content: [
      {
        type: "Container",
        props: {
          id: "outer-anchor",
          styles: {
            base: {
              layout: {
                htmlTag: "a",
                desktop: { display: "flex" },
              },
            },
          },
          link: { type: "external", url: "#outer" },
          items: [
            {
              type: "Heading",
              props: { id: "badge", level: "h2", text: "<p>Badge</p>" },
            },
            {
              type: "Button",
              props: {
                id: "inner-button",
                button: {
                  link: {
                    type: "external",
                    url: "https://example.com/",
                    label: "Inner link",
                  },
                },
              },
            },
            {
              type: "Text",
              props: {
                id: "inner-text",
                text: '<p><a href="/more/">More</a></p>',
              },
            },
          ],
        },
      },
    ],
  };

  function renderPublished(data: unknown = NESTED_COMPOSITION) {
    return renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <PuckRender initialData={data as never} />
      </QueryClientProvider>,
    );
  }

  it("emits no warning markup, attributes or copy on the published page", () => {
    const html = renderPublished();

    expect(html).not.toMatch(/nested link/i);
    expect(html).not.toContain("data-puck-nested-link-warning");
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain("linked Container");
  });

  it("keeps the authored nested anchors instead of degrading them", () => {
    const html = renderPublished();

    expect((html.match(/<a\b/g) ?? []).length).toBe(3);
    expect(html).toContain('href="#outer"');
    expect(html).toContain('href="https://example.com/"');
    expect(html).toContain('href="/more/"');
    expect(html).not.toContain("<span>Inner link</span>");
  });

  it("keeps the rendered anchor tree byte-identical while the warning is active", () => {
    const NestedButtonSlot = ((props?: {
      as?: React.ElementType;
      [key: string]: unknown;
    }) => {
      const { as: As = "div", ...rest } = props ?? {};

      return (
        <As {...rest}>
          {renderButtonBlock({
            id: "inner-button",
            button: {
              link: {
                type: "external",
                url: "https://example.com/",
                label: "Inner link",
              },
            },
            puck: PUBLIC_PUCK,
          } as never)}
        </As>
      );
    }) as unknown as SlotComponent;

    function renderContainerWith(editor: boolean, puck: PuckContext) {
      const render = (
        editor
          ? editorComponentConfigs.Container
          : renderComponentConfigs.Container
      )?.render as unknown as (
        input: Record<string, unknown>,
      ) => React.ReactNode;

      return renderToStaticMarkup(
        render(
          mergePropsWithDefaults(CONTAINER_DEFAULT_PROPS, {
            id: "outer-anchor",
            link: EXTERNAL_LINK,
            styles: ANCHORED_STYLES,
            items: NestedButtonSlot,
            puck,
          }),
        ),
      );
    }

    // The property warning is active for this composition.
    expect(renderWarning(linkedAnchorContainer([LINKED_BUTTON]))).toContain(
      "Nested link",
    );

    const editorHtml = renderContainerWith(true, {
      ...CANVAS_PUCK,
      dragRef: () => undefined,
    });
    const publicHtml = renderContainerWith(false, PUBLIC_PUCK);

    expect(publicHtml).toBe(editorHtml);
    expect(publicHtml).not.toMatch(/nested link/i);
    expect(publicHtml).not.toContain("data-puck-nested-link-warning");
    expect((publicHtml.match(/<a\b/g) ?? []).length).toBe(2);
  });
});
