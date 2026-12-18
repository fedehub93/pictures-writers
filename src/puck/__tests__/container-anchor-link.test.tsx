// @vitest-environment happy-dom
import type { CustomField, Field, PuckContext, SlotComponent } from "@puckeditor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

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
 * Lucide's `DynamicIcon` loads lazily, so static markup would keep no icon
 * element. The stub keeps the attributes the Icon block hands its root: the
 * classes, style variables and selection ref.
 */
vi.mock("@/shared/ui/icon-picker", () => ({
  Icon: ({
    name,
    ...props
  }: { name?: string } & React.SVGProps<SVGSVGElement>) => (
    <svg data-icon={name} {...props} />
  ),
}));

import { CONTAINER_DEFAULT_PROPS } from "../blocks/defaults";
import { ContainerLinkField } from "../blocks/Container/field";
import { renderContainerBlock } from "../blocks/Container/render";
import type { ContainerBlockProps } from "../blocks/Container/types";
import { config as pageEditorConfig, editorComponentConfigs } from "../config";
import { gateEditorConfig } from "../editor/text-edit-mode/text-edit-gate";
import { mergePropsWithDefaults } from "../lib/merge-props";
import type { LinkProps } from "../fields/link/types";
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

function resolvedFields(htmlTag?: unknown) {
  const resolveFields = editorComponentConfigs.Container?.resolveFields;

  if (!resolveFields) throw new Error("Container has no resolveFields");

  const layout = htmlTag === undefined ? {} : { htmlTag };

  // Puck's documented field-resolution hook decides which fields the
  // properties panel mounts for a block, so this is the panel seam.
  return resolveFields(
    {
      props: {
        id: "container",
        items: [],
        styles: { base: { layout } },
      },
    } as never,
    {} as never,
  ) as Record<string, Field>;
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

describe("Container link field", () => {
  it("is offered only while the HTML tag is the anchor", () => {
    expect(resolvedFields("a")).toHaveProperty("link");
    expect(resolvedFields("a").link).toBe(ContainerLinkField);

    for (const htmlTag of [undefined, "default", "div", "section", "nav", "marquee", 7]) {
      const fields = resolvedFields(htmlTag);

      expect(fields, `tag ${String(htmlTag)} must not offer the link`).not.toHaveProperty(
        "link",
      );
      expect(fields).toHaveProperty("styles");
      expect(fields).toHaveProperty("animation");
    }
  });

  it("offers the shared Smart link control without its label field", async () => {
    const field = ContainerLinkField as CustomField<LinkProps | undefined>;

    function Harness() {
      const [value, setValue] = useState<LinkProps | undefined>(undefined);

      return field.render({
        field,
        name: "link",
        id: "link",
        value,
        onChange: (next) => setValue(next as LinkProps | undefined),
      });
    }

    const host = await mount(<Harness />);

    expect(host.querySelector('[id="type"]')).not.toBeNull();
    expect(host.querySelector('[id="url"]')).not.toBeNull();
    expect(host.querySelector('[id="openInNewTab"]')).not.toBeNull();
    expect(host.querySelector('[id="label"]')).toBeNull();
    expect(host.textContent).not.toContain("Label");
  });

  it("stores the target as a sparse top-level Smart link without a label", async () => {
    const field = ContainerLinkField as CustomField<LinkProps | undefined>;
    const onChange = vi.fn();

    function Harness() {
      const [value, setValue] = useState<LinkProps | undefined>(undefined);

      return field.render({
        field,
        name: "link",
        id: "link",
        value,
        onChange: (next) => {
          const link = next as LinkProps | undefined;
          setValue(link);
          onChange(link);
        },
      });
    }

    const host = await mount(<Harness />);
    const input = host.querySelector<HTMLInputElement>('[id="url"]')!;
    const setValue = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!;

    act(() => {
      setValue.call(input, "https://example.com/");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect(onChange.mock.calls.at(-1)?.[0]).toEqual({
      type: "external",
      url: "https://example.com/",
    });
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
    expect(anchor.getAttribute("data-prefetch")).toBe("false");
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
