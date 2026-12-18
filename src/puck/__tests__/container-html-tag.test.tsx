// @vitest-environment happy-dom
import type { PuckContext, SlotComponent } from "@puckeditor/core";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CONTAINER_DEFAULT_PROPS } from "../blocks/defaults";
import { editorComponentConfigs } from "../config";
import { HTML_TAGS, type HtmlTag } from "../lib/html-tag";
import { mergePropsWithDefaults } from "../lib/merge-props";
import { PuckRender, renderComponentConfigs } from "../render-config";
import type { PuckStyles } from "../utils/style-tree";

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

type TagSlotProps = {
  as?: HtmlTag;
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  ref?: React.Ref<HTMLElement>;
};

/**
 * Stand-in for Puck's slot. The real slot forwards `as` to the element it
 * renders (React 19 passes `ref` as a normal prop), so the stub does the same:
 * the block's chosen root tag and drag ref both land on this element.
 */
const TagSlot = ({ as = "div", ref, ...rest }: TagSlotProps = {}) => {
  const Tag = as as React.ElementType;

  return <Tag ref={ref} data-slot="stub" {...rest} />;
};

const SLOT = TagSlot as unknown as SlotComponent;

function renderContainer(
  props: Record<string, unknown>,
  puck: PuckContext = PUBLIC_PUCK,
  editor = false,
) {
  const render = (
    editor
      ? editorComponentConfigs.Container
      : renderComponentConfigs.Container
  )?.render as unknown as (input: Record<string, unknown>) => React.ReactNode;

  return render(
    mergePropsWithDefaults(CONTAINER_DEFAULT_PROPS, {
      id: "container",
      items: SLOT,
      ...props,
      puck,
    }),
  );
}

const STYLES: PuckStyles = {
  base: {
    layout: {
      desktop: { display: "flex", flexDirection: "column" },
      cssId: "testimonials",
    },
    size: { desktop: { width: "50%" } },
    spacing: { desktop: { marginTop: "12px" } },
    typography: { desktop: { fontSize: "1.5rem" } },
    decoration: { desktop: { backgroundColor: "var(--accent)" } },
  },
};

function stylesWithLayout(layout: Record<string, unknown>): PuckStyles {
  return {
    ...STYLES,
    base: {
      ...STYLES.base,
      layout: {
        ...(STYLES.base?.layout as Record<string, unknown>),
        ...layout,
      } as PuckStyles["base"] extends { layout?: infer L } ? L : never,
    },
  };
}

function rootOpeningTag(html: string) {
  return html.slice(0, html.indexOf(">") + 1);
}

function assertSingleRoot(html: string, tag: HtmlTag) {
  const opening = rootOpeningTag(html);

  expect(opening.startsWith(`<${tag} `), `root should be <${tag}>`).toBe(true);
  expect(html.endsWith(`</${tag}>`)).toBe(true);
  // No wrapper was added around the slot root: only the chosen element opens.
  expect((html.match(new RegExp(`<${tag}\\b`, "g")) ?? []).length).toBe(1);
  expect((html.match(/<\/[a-z]+\s*>/g) ?? []).length).toBe(1);
  expect(opening).toContain("puck-layout puck-dim puck-typo puck-deco puck-block-root");
  expect(opening).toContain("puck-display puck-display-d");
  expect(opening).toContain("puck-anim-bounce");
  expect(opening).toContain('id="testimonials"');
  expect(html).toContain("--disp-d:flex");
  expect(html).toContain("--fd-d:column");
  expect(html).toContain("--w-d:50%");
  expect(html).toContain("--mt-d:12px");
  expect(html).toContain("--fs-d:1.5rem");
  expect(html).toContain("--bgc-d:var(--accent)");
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function cleanup() {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  document.body.innerHTML = "";
  root = null;
  container = null;
}

afterEach(cleanup);

async function mount(node: React.ReactNode) {
  cleanup();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  await act(async () => {
    root!.render(
      <QueryClientProvider client={new QueryClient()}>
        {node}
      </QueryClientProvider>,
    );
  });

  return container;
}

const TAG_ELEMENTS = HTML_TAGS.filter((tag) => tag !== "a");

describe("Container HTML tag render", () => {
  it.each(TAG_ELEMENTS)(
    "renders <%s> as the single root in both render paths",
    (tag) => {
      const props = {
        styles: stylesWithLayout({ htmlTag: tag }),
        animation: { preset: "bounce" },
      };

      const editorHtml = renderToStaticMarkup(
        renderContainer(props, CANVAS_PUCK, true),
      );
      const publicHtml = renderToStaticMarkup(
        renderContainer(props, PUBLIC_PUCK, false),
      );

      assertSingleRoot(editorHtml, tag);
      assertSingleRoot(publicHtml, tag);
      expect(publicHtml).toBe(editorHtml);
    },
  );

  it("keeps the native div root for an anchor tag with no link", () => {
    const props = {
      styles: stylesWithLayout({ htmlTag: "a" }),
      animation: { preset: "bounce" },
    };

    const editorHtml = renderToStaticMarkup(
      renderContainer(props, CANVAS_PUCK, true),
    );
    const publicHtml = renderToStaticMarkup(
      renderContainer(props, PUBLIC_PUCK, false),
    );

    assertSingleRoot(editorHtml, "div");
    assertSingleRoot(publicHtml, "div");
    expect(publicHtml).toBe(editorHtml);
    expect(publicHtml).not.toContain("<a");
  });

  it("renders byte-identically for absent, default and unknown tags", () => {
    const withoutTag = { styles: STYLES };
    const explicitDefault = {
      styles: stylesWithLayout({ htmlTag: "default" }),
    };

    const baselineEditor = renderToStaticMarkup(
      renderContainer(withoutTag, CANVAS_PUCK, true),
    );
    const baselinePublic = renderToStaticMarkup(
      renderContainer(withoutTag, PUBLIC_PUCK, false),
    );

    expect(rootOpeningTag(baselineEditor).startsWith("<div ")).toBe(true);
    expect(baselinePublic).toBe(baselineEditor);

    for (const malformedValue of [
      "script",
      null,
      "",
      "marquee",
      7,
      {},
    ]) {
      const props = { styles: stylesWithLayout({ htmlTag: malformedValue }) };

      expect(
        renderToStaticMarkup(renderContainer(props, CANVAS_PUCK, true)),
      ).toBe(baselineEditor);
    }

    expect(
      renderToStaticMarkup(
        renderContainer(explicitDefault, CANVAS_PUCK, true),
      ),
    ).toBe(baselineEditor);
    expect(
      renderToStaticMarkup(renderContainer(explicitDefault, PUBLIC_PUCK, false)),
    ).toBe(baselinePublic);
  });

  it("keeps the same single root and drag ref on a chosen tag in the canvas", async () => {
    const dragRef = vi.fn();

    const host = await mount(
      renderContainer(
        {
          styles: stylesWithLayout({ htmlTag: "section" }),
          animation: { preset: "bounce" },
        },
        { ...CANVAS_PUCK, dragRef },
        true,
      ),
    );
    const rootElement = host.firstElementChild as HTMLElement | null;

    expect(rootElement).not.toBeNull();
    expect(host.children).toHaveLength(1);
    expect(rootElement!.tagName).toBe("SECTION");
    expect(dragRef.mock.calls.at(-1)?.[0]).toBe(rootElement);
    expect(rootElement!.id).toBe("testimonials");
    expect(rootElement!.classList.contains("puck-layout")).toBe(true);
    expect(rootElement!.classList.contains("puck-display")).toBe(true);
    expect(rootElement!.classList.contains("puck-anim-bounce")).toBe(true);
    expect(rootElement!.style.getPropertyValue("--disp-d")).toBe("flex");
    expect(rootElement!.style.getPropertyValue("--w-d")).toBe("50%");
    expect(rootElement!.dataset.slot).toBe("stub");
  });

  it("keeps an explicit div identical to a Container with no tag", async () => {
    const dragRef = vi.fn();

    const host = await mount(
      renderContainer(
        { styles: stylesWithLayout({ htmlTag: "div" }) },
        { ...CANVAS_PUCK, dragRef },
        true,
      ),
    );
    const rootElement = host.firstElementChild as HTMLElement;

    expect(rootElement.tagName).toBe("DIV");
    expect(dragRef.mock.calls.at(-1)?.[0]).toBe(rootElement);
  });

  it("renders the chosen root through the real public Puck slot", () => {
    const client = new QueryClient();
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PuckRender
          initialData={{
            root: { props: {} },
            content: [
              {
                type: "Container",
                props: {
                  id: "tagged-container",
                  items: [
                    {
                      type: "Heading",
                      props: {
                        id: "tagged-heading",
                        text: "<p>Heading</p>",
                      },
                    },
                  ],
                  styles: stylesWithLayout({ htmlTag: "section" }),
                },
              },
            ],
          }}
        />
      </QueryClientProvider>,
    );

    expect(html).toContain("<section ");
    expect(html).toContain('id="testimonials"');
    expect(html).toContain("<h2");
    expect(html).toContain("Heading");
    expect(html).not.toContain("<section id=\"tagged-container\"");
    expect(html.match(/<section\b/g)).toHaveLength(1);
  });

  it("does not change another block's root when a stored tag is present", () => {
    const heading = renderComponentConfigs.Heading
      ?.render as unknown as (input: Record<string, unknown>) => React.ReactNode;

    const html = renderToStaticMarkup(
      heading({
        id: "heading",
        text: "<p>Title</p>",
        styles: { base: { layout: { htmlTag: "section" } } },
        puck: PUBLIC_PUCK,
      }),
    );

    expect(rootOpeningTag(html).startsWith("<h2 ")).toBe(true);
    expect(html).not.toContain("<section");
  });
});
