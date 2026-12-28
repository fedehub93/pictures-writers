// @vitest-environment happy-dom
import type { CustomField, Field, PuckContext, SlotComponent } from "@puckeditor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const puckMock = vi.hoisted(() => ({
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
      selector(puckMock.state),
    useGetPuck: () => () => puckMock.state,
  };
});

/**
 * The link editor only needs the tRPC hook to build its entity-picker query
 * options. The entity list is part of the fixture, so the panel can render its
 * destination control without a server.
 */
vi.mock("@/trpc/client", () => {
  const items = [{ id: "root-1", rootId: "root-1", title: "Home" }];
  const queryOptions = (input: unknown) => ({
    queryKey: ["container-anchor-link-test", input],
    queryFn: () => new Promise<never>(() => undefined),
    initialData: { items, total: items.length },
  });
  const getMany = { getMany: { queryOptions } };

  return {
    useTRPC: () => ({
      pages: getMany,
      posts: getMany,
      products: getMany,
      categories: getMany,
      productCategories: getMany,
    }),
  };
});

/**
 * `next/link` is replaced by a plain anchor that exposes whether the shared
 * Smart link component disabled prefetching. Its ref is passed through in
 * React 19, so the drag-ref assertions can still observe the anchor element.
 */
vi.mock("next/link", () => ({
  default: ({
    prefetch,
    children,
    ...props
  }: React.ComponentProps<"a"> & { prefetch?: boolean }) => (
    <a {...props} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
}));

/**
 * The Icon block glyph loads lazily, so static markup would keep no glyph
 * nodes. The stub keeps the attributes the block hands its root: the classes,
 * style variables and selection ref.
 */
vi.mock("@/puck/blocks/Icon/ui/icon-glyph", () => ({
  IconGlyph: ({
    name,
    ...props
  }: { name?: string } & React.SVGProps<SVGSVGElement>) => (
    <svg data-icon={name} {...props} />
  ),
}));

import { CONTAINER_DEFAULT_PROPS } from "../blocks/defaults";
import { ContainerLinkEditor } from "../blocks/Container/ui/container-link-editor";
import { renderContainerBlock } from "../blocks/Container/render";
import type { ContainerBlockProps } from "../blocks/Container/types";
import { config as pageEditorConfig, editorComponentConfigs } from "../config";
import { gateEditorConfig } from "../editor/text-edit-mode/text-edit-gate";
import type { HtmlTagChoice } from "../lib/html-tag";
import { mergePropsWithDefaults } from "../lib/merge-props";
import type { LinkProps } from "../fields/link/types";
import { PuckRender, renderComponentConfigs } from "../render-config";
import { AccordionCoordinator } from "../utils/accordion-coordinator";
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

const LINK: LinkProps = {
  type: "external",
  url: "#testimonianze",
};

/**
 * Stand-in for Puck's slot: the real slot forwards its element props (and
 * children from the slot content) to the `as` component.
 */
type TagSlotProps = {
  as?: React.ElementType;
  children?: React.ReactNode;
  [key: string]: unknown;
};

const TagSlot: SlotComponent = (props?: TagSlotProps) => {
  const {
    as: As = "div",
    children = <span data-slot-content />,
    ...rest
  } = props ?? {};

  return <As {...rest}>{children}</As>;
};

function stylesWith(layout: Record<string, unknown>): PuckStyles {
  return {
    base: {
      layout: { desktop: { display: "flex" }, ...layout },
      size: { desktop: { width: "50%" } },
      spacing: { desktop: { marginTop: "12px" } },
      typography: { desktop: { fontSize: "1.5rem" } },
      decoration: { desktop: { backgroundColor: "var(--accent)" } },
    },
  };
}

function renderContainer(
  props: Record<string, unknown>,
  puck: PuckContext = PUBLIC_PUCK,
  editor = false,
) {
  const render = (
    editor ? editorComponentConfigs.Container : renderComponentConfigs.Container
  )?.render as unknown as (input: Record<string, unknown>) => React.ReactNode;

  return render(
    mergePropsWithDefaults(CONTAINER_DEFAULT_PROPS, {
      id: "container",
      items: TagSlot as unknown as SlotComponent,
      ...props,
      puck,
    }),
  );
}

function setSelectedContainer(props: Record<string, unknown>) {
  puckMock.state.selectedItem = {
    type: "Container",
    props: {
      id: "container",
      items: [],
      ...props,
    },
  };
}

async function mountContainerStyles(htmlTag?: HtmlTagChoice) {
  const layout = htmlTag ? { htmlTag } : {};
  const styles: PuckStyles = { base: { layout } };
  setSelectedContainer({ styles, link: undefined });

  const field = editorComponentConfigs.Container?.fields?.styles as Field;
  const FieldComponent = (field as CustomField<PuckStyles>).render as unknown as
    ComponentType<Record<string, unknown>>;

  const host = await mount(
    <AccordionCoordinator>
      <FieldComponent
        field={field}
        name="styles"
        id="styles"
        value={styles}
        onChange={vi.fn()}
      />
    </AccordionCoordinator>,
  );

  const trigger = host.querySelector<HTMLButtonElement>(
    '[data-accordion-field="layout"]',
  );
  if (!trigger) throw new Error("Layout accordion trigger is missing");

  act(() => {
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });

  return host;
}

const LEGACY_COMPOSITION = {
  root: {},
  content: [
    {
      type: "Container",
      props: {
        id: "legacy-cue",
        link: { type: "external", url: "#testimonianze" },
        styles: {
          base: {
            layout: {
              desktop: {
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                rowGap: "1rem",
              },
              cssId: "testimonianze-cue",
              htmlTag: "a",
            },
            typography: { desktop: { color: "var(--primary)" } },
          },
          states: {
            hover: {
              typography: {
                values: { desktop: { color: "var(--accent)" } },
              },
            },
          },
        },
        items: [
          {
            type: "Heading",
            props: {
              id: "legacy-badge",
              level: "h2",
              text: "<p>Cosa dicono i nostri studenti</p>",
              styles: {
                base: {
                  spacing: { desktop: { padding: "0.5rem 1rem" } },
                  decoration: {
                    desktop: { backgroundColor: "#111111", borderRadius: "999px" },
                  },
                  typography: { desktop: { color: "#ffffff" } },
                },
                states: {
                  hover: {
                    decoration: {
                      values: { desktop: { backgroundColor: "#222222" } },
                    },
                  },
                },
              },
            },
          },
          {
            type: "Icon",
            props: {
              id: "legacy-chevron",
              icon: { name: "circle-chevron-down" },
              animation: { preset: "bounce" },
              styles: {
                base: { size: { desktop: { width: "2rem", height: "2rem" } } },
              },
            },
          },
        ],
      },
    },
  ],
};

function renderPuck(data: unknown) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <PuckRender initialData={data as never} />
    </QueryClientProvider>,
  );
}

const INITIAL_URL = window.location.href;

function spyScrollIntoView() {
  const originalDescriptor = Object.getOwnPropertyDescriptor(
    Element.prototype,
    "scrollIntoView",
  );
  const scrollIntoView = vi.fn();
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    writable: true,
    value: scrollIntoView,
  });

  return {
    scrollIntoView,
    restore() {
      if (originalDescriptor) {
        Object.defineProperty(
          Element.prototype,
          "scrollIntoView",
          originalDescriptor,
        );
      } else {
        delete (Element.prototype as { scrollIntoView?: unknown })
          .scrollIntoView;
      }
    },
  };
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

describe("Container link editor", () => {
  it("is not a top-level panel field and has no Link accordion", () => {
    const fields = editorComponentConfigs.Container?.fields ?? {};

    expect(fields).not.toHaveProperty("link");
    expect(fields).not.toHaveProperty("nestedLinkWarning");
    expect(Object.keys(fields)).toEqual(["styles", "items", "animation"]);
  });

  it("renders the link fields inline under HTML tag only while the tag is a", async () => {
    const anchorHost = await mountContainerStyles("a");
    const htmlTag = anchorHost.querySelector<HTMLElement>("#htmlTag");
    const linkType = anchorHost.querySelector<HTMLElement>("#type");
    const url = anchorHost.querySelector<HTMLElement>("#url");

    expect(htmlTag).not.toBeNull();
    expect(linkType).not.toBeNull();
    expect(url).not.toBeNull();
    expect(anchorHost.querySelector('[data-accordion-field="link"]')).toBeNull();
    expect(
      htmlTag!.compareDocumentPosition(linkType!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(anchorHost.querySelector('[id="label"]')).toBeNull();
    expect(anchorHost.textContent).not.toContain("Label");

    const sectionHost = await mountContainerStyles("section");
    expect(sectionHost.querySelector("#htmlTag")).not.toBeNull();
    expect(sectionHost.querySelector("#type")).toBeNull();
    expect(sectionHost.querySelector("#url")).toBeNull();
  });

  it("offers the shared Smart link control without its label field", async () => {
    setSelectedContainer({
      styles: { base: { layout: { htmlTag: "a" } } },
    });

    const host = await mount(<ContainerLinkEditor />);

    expect(host.querySelector('[id="type"]')).not.toBeNull();
    expect(host.querySelector('[id="url"]')).not.toBeNull();
    expect(host.querySelector('[id="openInNewTab"]')).not.toBeNull();
    expect(host.querySelector('[id="label"]')).toBeNull();
    expect(host.textContent).not.toContain("Label");
  });

  it("stores the target as a sparse top-level Smart link without a label", async () => {
    setSelectedContainer({
      styles: { base: { layout: { htmlTag: "a" } } },
      items: [],
    });
    puckMock.state.dispatch.mockClear();

    const host = await mount(<ContainerLinkEditor />);
    const input = host.querySelector<HTMLInputElement>('[id="url"]')!;
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!;

    act(() => {
      setValue.call(input, "https://example.com/");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect(puckMock.state.dispatch).toHaveBeenCalledWith({
      type: "replace",
      destinationIndex: 0,
      destinationZone: "root:default-zone",
      data: expect.objectContaining({
        props: expect.objectContaining({
          link: { type: "external", url: "https://example.com/" },
        }),
      }),
    });
  });

  it("renders nothing when the selected Container is not an anchor", async () => {
    setSelectedContainer({
      styles: { base: { layout: { htmlTag: "section" } } },
    });

    const host = await mount(<ContainerLinkEditor />);

    expect(host.querySelector("#type")).toBeNull();
    expect(host.children).toHaveLength(0);
  });
});

describe("Container anchor render", () => {
  it("renders one real anchor root wrapping all slot children", () => {
    const html = renderPuck({
      root: {},
      content: [
        {
          type: "Container",
          props: {
            id: "anchor-container",
            link: LINK,
            styles: stylesWith({
              desktop: { display: "flex", flexDirection: "column" },
              cssId: "testimonianze",
              htmlTag: "a",
            }),
            animation: { preset: "bounce" },
            items: [
              {
                type: "Heading",
                props: { id: "anchor-heading", text: "<p>Heading</p>" },
              },
              {
                type: "Icon",
                props: { id: "anchor-icon", icon: { name: "circle-chevron-down" } },
              },
            ],
          },
        },
      ],
    });

    expect((html.match(/<a\b/g) ?? []).length).toBe(1);

    const page = document.createElement("div");
    page.innerHTML = html;
    const anchor = page.querySelector("a") as HTMLAnchorElement;

    expect(page.querySelectorAll("a")).toHaveLength(1);
    expect(anchor.tagName).toBe("A");
    expect(anchor.getAttribute("href")).toBe("#testimonianze");
    expect(anchor.id).toBe("testimonianze");
    // A fragment-only link renders as a native anchor, not through next/link:
    // the Next router swallows a repeat click to the hash already in the URL
    // (vercel/next.js#88986), while the browser repeats the scroll.
    expect(anchor.getAttribute("data-prefetch")).toBeNull();
    expect(anchor.className).toContain(
      "puck-layout puck-dim puck-typo puck-deco puck-block-root",
    );
    expect(anchor.className).toContain("puck-anim-bounce");
    expect(anchor.style.getPropertyValue("--fd-d")).toBe("column");
    expect(anchor.style.getPropertyValue("--w-d")).toBe("50%");
    expect(anchor.textContent).toContain("Heading");
    expect(anchor.querySelector('[data-icon="circle-chevron-down"]')).not.toBeNull();

    // Both children sit inside the anchor, with no intermediate wrapper.
    expect(
      Array.from(anchor.children).map((child) => child.tagName.toUpperCase()),
    ).toEqual(["H2", "SVG"]);
  });

  it("carries target and rel when the link opens in a new tab", () => {
    const html = renderToStaticMarkup(
      renderContainer({
        link: { ...LINK, url: "https://example.com/", openInNewTab: true },
        styles: stylesWith({ htmlTag: "a" }),
      }),
    );

    expect(html.startsWith("<a ")).toBe(true);
    expect(html).toContain('href="https://example.com/"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noreferrer"');
    expect(html).toContain('data-prefetch="false"');
  });

  it("omits target and rel when the link opens in the same tab", () => {
    const html = renderToStaticMarkup(
      renderContainer({
        link: { ...LINK, url: "https://example.com/" },
        styles: stylesWith({ htmlTag: "a" }),
      }),
    );

    expect(html).toContain('href="https://example.com/"');
    expect(html).not.toContain("target=");
    expect(html).not.toContain("rel=");
  });

  it("leaves the browser default in place for a fragment-only anchor", async () => {
    const host = await mount(
      renderContainer({
        link: LINK,
        styles: stylesWith({ htmlTag: "a", cssId: "testimonianze" }),
      }),
    );
    const anchor = host.querySelector("a") as HTMLAnchorElement;
    const event = new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      anchor.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(false);
    window.history.replaceState(null, "", INITIAL_URL);
  });

  it("keeps path and absolute URLs on next/link", () => {
    for (const [name, url] of [
      ["path", "/#testimonianze"],
      ["absolute", "https://example.com/#testimonianze"],
    ] as const) {
      const html = renderToStaticMarkup(
        renderContainer({
          link: { type: "external", url },
          styles: stylesWith({ htmlTag: "a" }),
        }),
      );

      expect(html, name).toContain(`href="${url}"`);
      expect(html, name).toContain('data-prefetch="false"');
    }
  });

  it("repeats the scroll for a full-URL fragment already in the address without pushing history", async () => {
    const href = `${window.location.pathname}${window.location.search}#testimonianze`;
    window.history.replaceState(null, "", href);
    const { scrollIntoView, restore } = spyScrollIntoView();
    const pushState = vi.spyOn(window.history, "pushState");

    try {
      const host = await mount(
        renderContainer({
          link: { type: "external", url: href },
          styles: stylesWith({ htmlTag: "a", cssId: "testimonianze" }),
        }),
      );
      const anchor = host.querySelector("a") as HTMLAnchorElement;
      // The full URL still goes through next/link, but its repeat click
      // performs the same-document fragment scroll itself.
      expect(anchor.getAttribute("data-prefetch")).toBe("false");

      const event = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        anchor.dispatchEvent(event);
      });

      expect(event.defaultPrevented).toBe(true);
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(scrollIntoView.mock.instances[0]).toBe(anchor);
      expect(pushState).not.toHaveBeenCalled();
    } finally {
      pushState.mockRestore();
      restore();
      window.history.replaceState(null, "", INITIAL_URL);
    }
  });

  it("leaves other fragments and destinations to next/link", async () => {
    const { scrollIntoView, restore } = spyScrollIntoView();
    const currentPath = `${window.location.pathname}${window.location.search}`;

    try {
      for (const [name, location, href] of [
        ["another hash", `${currentPath}#other`, `${currentPath}#testimonianze`],
        ["another path", "/#testimonianze", "/altra-pagina/#testimonianze"],
        ["another query", "/#testimonianze", "/?page=2#testimonianze"],
      ] as const) {
        window.history.replaceState(null, "", location);
        const host = await mount(
          renderContainer({
            link: { type: "external", url: href },
            styles: stylesWith({ htmlTag: "a" }),
          }),
        );
        const anchor = host.querySelector("a") as HTMLAnchorElement;

        const event = new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
        });
        act(() => {
          anchor.dispatchEvent(event);
        });

        expect(event.defaultPrevented, name).toBe(false);
        expect(scrollIntoView, name).not.toHaveBeenCalled();
      }
    } finally {
      restore();
      window.history.replaceState(null, "", INITIAL_URL);
    }
  });

  it("scrolls a malformed percent fragment without throwing", async () => {
    const href = `${window.location.pathname}${window.location.search}#100%`;
    window.history.replaceState(null, "", href);
    const { scrollIntoView, restore } = spyScrollIntoView();

    try {
      const host = await mount(
        renderContainer({
          link: { type: "external", url: href },
          styles: stylesWith({ htmlTag: "a", cssId: "probe" }),
        }),
      );
      const target = document.createElement("div");
      target.id = "100%";
      host.appendChild(target);
      const anchor = host.querySelector("a") as HTMLAnchorElement;

      const event = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        anchor.dispatchEvent(event);
      });

      expect(event.defaultPrevented).toBe(true);
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      expect(scrollIntoView.mock.instances[0]).toBe(target);
    } finally {
      restore();
      window.history.replaceState(null, "", INITIAL_URL);
    }
  });

  it("attaches the drag ref to the anchor root", async () => {
    const dragRef = vi.fn();
    const host = await mount(
      renderContainer(
        {
          link: LINK,
          styles: stylesWith({ htmlTag: "a", cssId: "testimonials" }),
          animation: { preset: "bounce" },
        },
        { ...CANVAS_PUCK, dragRef },
        true,
      ),
    );
    const rootElement = host.firstElementChild as HTMLElement;

    expect(host.children).toHaveLength(1);
    expect(rootElement.tagName).toBe("A");
    expect(rootElement.id).toBe("testimonials");
    expect(rootElement.classList.contains("puck-layout")).toBe(true);
    expect(rootElement.classList.contains("puck-dim")).toBe(true);
    expect(rootElement.classList.contains("puck-typo")).toBe(true);
    expect(rootElement.classList.contains("puck-deco")).toBe(true);
    expect(rootElement.classList.contains("puck-block-root")).toBe(true);
    expect(rootElement.classList.contains("puck-anim-bounce")).toBe(true);
    expect(rootElement.style.getPropertyValue("--disp-d")).toBe("flex");
    expect(rootElement.style.getPropertyValue("--w-d")).toBe("50%");
    expect(rootElement.querySelector("[data-slot-content]")).not.toBeNull();
    expect(dragRef.mock.calls.at(-1)?.[0]).toBe(rootElement);
  });

  it("falls back to the native div for a missing, unresolved or broken link", () => {
    for (const [name, link] of [
      ["missing", undefined],
      ["empty url", { type: "external", url: "" }],
      ["unresolved entity", { type: "page", pageId: "root-1", label: "About" }],
      ["broken resolved link", { label: "Removed page" }],
      ["malformed link", "not-a-link"],
    ] as const) {
      const html = renderToStaticMarkup(
        renderContainer({
          link,
          styles: stylesWith({ htmlTag: "a", cssId: "testimonials" }),
          animation: { preset: "bounce" },
        }),
      );

      expect(html.startsWith("<div "), `${name} should render the div root`).toBe(
        true,
      );
      expect(html.endsWith("</div>")).toBe(true);
      expect(html, `${name} must not emit an anchor`).not.toContain("<a");
      expect(html).toContain('id="testimonials"');
      expect(html).toContain("puck-anim-bounce");
    }
  });

  it("ignores a stored link when the tag is switched away from a", () => {
    for (const htmlTag of ["section", "div", "default"]) {
      const html = renderToStaticMarkup(
        renderContainer({
          link: LINK,
          styles: stylesWith({ htmlTag, cssId: "switched" }),
        }),
      );

      expect(html.startsWith("<section ") || html.startsWith("<div ")).toBe(true);
      expect(html).not.toContain("<a");
      expect(html).not.toContain('href="#testimonianze"');
      expect(html).toContain('id="switched"');
    }
  });

  it("falls back to the div for an unknown tag even with a resolvable link", () => {
    const html = renderToStaticMarkup(
      renderContainer({
        link: LINK,
        styles: stylesWith({ htmlTag: "marquee" }),
      }),
    );

    expect(html.startsWith("<div ")).toBe(true);
    expect(html).not.toContain("<a");
    expect(html).not.toContain("href=");
  });

  it("emits identical editor and public markup for an anchored Container", () => {
    const props = {
      id: "anchored",
      link: { ...LINK, openInNewTab: true } as LinkProps,
      styles: stylesWith({ htmlTag: "a", cssId: "testimonials" }),
      animation: { preset: "bounce" },
    };
    const editorRender = gateEditorConfig(pageEditorConfig).components
      .Container?.render as unknown as (
      input: Record<string, unknown>,
    ) => React.ReactNode;
    const publicRender = renderComponentConfigs.Container?.render as unknown as (
      input: Record<string, unknown>,
    ) => React.ReactNode;
    const resolved = mergePropsWithDefaults(CONTAINER_DEFAULT_PROPS, {
      ...props,
      items: TagSlot as unknown as SlotComponent,
    });

    const editorHtml = renderToStaticMarkup(
      editorRender({ ...resolved, puck: { ...CANVAS_PUCK, dragRef: () => undefined } }),
    );
    const publicHtml = renderToStaticMarkup(
      publicRender({ ...resolved, puck: PUBLIC_PUCK }),
    );

    expect(editorHtml).toBe(publicHtml);
    expect(publicHtml.startsWith("<a ")).toBe(true);
  });
});

describe("legacy testimonial cue composition", () => {
  it("anchors the badge and icon together and keeps hover in existing states", () => {
    const html = renderPuck(LEGACY_COMPOSITION);

    // One anchor owns the whole stack, so the badge, the chevron and the gap
    // between them are one link.
    expect((html.match(/<a\b/g) ?? []).length).toBe(1);

    const page = document.createElement("div");
    page.innerHTML = html;
    const anchor = page.querySelector("a") as HTMLAnchorElement;
    const opening = anchor.outerHTML.slice(0, anchor.outerHTML.indexOf(">") + 1);

    expect(opening.startsWith("<a ")).toBe(true);
    expect(opening).toContain('href="#testimonianze"');
    expect(opening).toContain('id="testimonianze-cue"');
    expect(opening).toContain("puck-typo");
    expect(opening).toContain("--fd-d:column");
    expect(opening).toContain("--ai-d:center");
    expect(opening).toContain("--rgap-d:1rem");
    expect(opening).toContain("--tc-d:var(--primary)");
    expect(opening).toContain("--tc-h-d:var(--accent)");

    // The Heading keeps its own Decoration Hover state for the badge
    // background, while the Icon authors no colour of its own.
    const heading = anchor.querySelector("h2") as HTMLElement;
    expect(heading.className).toContain("puck-deco");
    expect(heading.style.getPropertyValue("--bgc-d")).toBe("#111111");
    expect(heading.style.getPropertyValue("--bgc-h-d")).toBe("#222222");

    const icon = anchor.querySelector(
      'svg[data-icon="circle-chevron-down"]',
    ) as SVGElement;
    const iconClasses = icon.getAttribute("class") ?? "";
    expect(icon).not.toBeNull();
    expect(iconClasses).toContain("puck-typo");
    expect(iconClasses).toContain("puck-dim");
    expect(iconClasses).toContain("puck-anim-bounce");
    expect(icon.style.getPropertyValue("--w-d")).toBe("2rem");
    expect(icon.style.getPropertyValue("--h-d")).toBe("2rem");
    expect(icon.style.getPropertyValue("--tc-d")).toBe("");
    expect(icon.style.getPropertyValue("--tc-h-d")).toBe("");
  });
});
