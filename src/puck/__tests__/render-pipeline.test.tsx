// @vitest-environment happy-dom
import type { PuckContext, SlotComponent } from "@puckeditor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { config as pageEditorConfig } from "../config";
import { editorConfigForRegion } from "../region/editor-config";
import { getTemplateEditorConfig } from "../template/editor-config";
import { renderConfigForRegion } from "../region/render-config";
import { PuckRender, renderComponentConfigs } from "../render-config";
import { BLOCK_DEFAULT_PROPS } from "../blocks/defaults";
import { mergePropsWithDefaults } from "../lib/merge-props";
import { migrateLayoutBlocks } from "../migrations/migrate-layout-blocks";
import { migrateStyleBase } from "../migrations/migrate-style-base";
import type { PuckStyles } from "../utils/style-tree";

import { renderBrandBlock } from "../blocks/Brand/render";
import { renderCopyrightBlock } from "../blocks/Copyright/render";
import { renderNavbarBlock } from "../blocks/NavbarBlock/render";

import { installPuckBaseStyles } from "./helpers/puck-base-css";
import { declarations, readPuckBaseRules } from "./helpers/css-rules";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

/**
 * Guards the consolidated render pipeline: for every block that is safe to
 * render without the database, the editor config and the public render config
 * must produce identical markup from the same props.
 *
 * Brand, Copyright and NavbarBlock are deliberately excluded: their public
 * entry goes through a server renderer that reads Installation settings or
 * resolves CMS links, while the editor canvas must stay database-free. They
 * remain covered by their server-renderer and block UI tests.
 */
const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

/**
 * The containing-block rule lives in `puck-base.css`, so the computed-style
 * assertion below needs the real stylesheet in the document. `happy-dom`
 * applies document stylesheets on `getComputedStyle`, which is how the canvas
 * and the published page are compared on the rule itself instead of on the
 * class string that carries it.
 */
let removeStyles: (() => void) | null = null;
let styleHost: HTMLDivElement | null = null;

beforeAll(() => {
  removeStyles = installPuckBaseStyles();
  styleHost = document.createElement("div");
  document.body.appendChild(styleHost);
});

afterAll(() => {
  removeStyles?.();
  styleHost?.remove();
});

function renderIntoDom(markup: string) {
  if (!styleHost) throw new Error("style host is not installed");

  styleHost.innerHTML = markup;

  const root = styleHost.firstElementChild as HTMLElement | null;

  if (!root) throw new Error("markup has no block root");

  return { root, position: window.getComputedStyle(root).position };
}

/** The box an absolutely positioned element would resolve offsets against. */
function positionedAncestor(element: Element) {
  let current = element.parentElement;

  while (current) {
    if (window.getComputedStyle(current).position !== "static") return current;
    current = current.parentElement;
  }

  return null;
}

const SlotStub = ({
  id,
  className,
  style,
}: {
  id?: string;
  className?: string;
  style?: React.CSSProperties;
}) => (
  <div id={id} data-slot="stub" className={className} style={style} />
);

/**
 * A slot whose content is not part of the block contract: it only carries an
 * absolutely positioned child, so the test can observe which box becomes its
 * containing block.
 */
const AbsoluteChildSlot: SlotComponent = (props) => (
  <div className={props?.className} style={props?.style}>
    <span data-abs-child style={{ position: "absolute", top: 0, left: 0 }} />
  </div>
);

type SharedCase = {
  name: string;
  props: Record<string, unknown>;
  /** Palette to use; page blocks leave it empty. */
  region?: "HEADER" | "FOOTER";
};

const SHARED_CASES: SharedCase[] = [
  {
    name: "Container",
    props: {
      items: SlotStub,
      styles: {
        base: {
          layout: { desktop: { display: "flex" } },
          spacing: { desktop: { paddingTop: "12px" } },
          typography: { desktop: { fontSize: "16px" } },
          decoration: { desktop: { backgroundColor: "var(--accent)" } },
        },
      },
    },
  },
  {
    name: "Image",
    props: { image: { src: "/cover.png", alt: "Cover" } },
  },
  {
    name: "Form",
    props: { form: { id: "", content: null, gtmEventName: "" } },
  },
  {
    name: "Separator",
    props: {
      styles: { base: { size: { desktop: { width: "100%", height: "2px" } } } },
    },
  },
  {
    name: "Icon",
    props: {
      icon: { name: "star" },
      styles: {
        base: { typography: { desktop: { color: "var(--primary)" } } },
      },
    },
  },
  {
    name: "Heading",
    props: {
      text: "Hello",
      styles: {
        base: {
          typography: { desktop: { fontSize: "2rem", fontWeight: "700" } },
          decoration: {
            desktop: {
              backgroundColor: "var(--accent)",
              borderBottomWidth: "2px",
            },
          },
        },
      },
    },
  },
  {
    name: "Text",
    props: {
      text: "Hello\nWorld",
      styles: {
        base: {
          spacing: { desktop: { marginTop: "12px" } },
          typography: {
            desktop: {
              fontSize: "18px",
              textAlign: "center",
              color: "var(--primary)",
            },
            tablet: { fontSize: "16px" },
          },
          decoration: {
            desktop: { backgroundColor: "var(--accent)" },
            mobile: { opacity: "0.8" },
          },
        },
      },
    },
  },
  {
    name: "Button",
    props: {
      button: {
        link: {
          type: "external",
          url: "https://example.com/",
          label: "Example",
        },
      },
    },
  },
  {
    name: "LinkList",
    region: "FOOTER",
    props: {
      content: {
        title: "Resources",
        links: [{ link: { type: "external", url: "/blog/", label: "Blog" } }],
      },
      styles: {
        base: {
          spacing: { desktop: { marginTop: "12px" } },
          typography: { desktop: { fontSize: "0.875rem" } },
        },
      },
    },
  },
  {
    name: "TopBar",
    region: "HEADER",
    props: {
      content: SlotStub,
      settings: { dismissible: false },
      styles: {
        base: {
          spacing: { desktop: { paddingTop: "8px" } },
          decoration: { desktop: { backgroundColor: "var(--accent)" } },
        },
      },
    },
  },
  {
    name: "SearchBar",
    region: "HEADER",
    props: {
      content: { placeholder: "Search", variant: "inline" },
      styles: {
        base: {
          spacing: { desktop: { marginTop: "8px" } },
          decoration: { desktop: { backgroundColor: "var(--accent)" } },
        },
      },
    },
  },
];

function renderThrough(
  render: (props: Record<string, unknown>) => React.ReactNode,
  props: Record<string, unknown>,
  puck: PuckContext = PUCK,
  defaults?: object,
) {
  const client = new QueryClient();
  const resolvedProps = defaults
    ? mergePropsWithDefaults(defaults, props)
    : props;

  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      {render({ ...resolvedProps, id: "pipeline-test", puck })}
    </QueryClientProvider>,
  );
}

type RenderEntry = {
  render: (props: Record<string, unknown>) => React.ReactNode;
};

function componentsFor(region?: SharedCase["region"]) {
  if (region) {
    return {
      editor: editorConfigForRegion(region).components,
      public: renderConfigForRegion(region).components,
    };
  }

  return {
    editor: pageEditorConfig.components,
    public: renderComponentConfigs,
  };
}

/**
 * Render one case through both configs.
 *
 * The editor render applies the shared defaults by hand because this seam calls
 * the render function directly instead of mounting the canvas. It receives a
 * drag ref on purpose: the two paths must stay identical once Puck hands the
 * ref over, so the editor version of the props is what this parity test
 * compares.
 */
function renderCase({ name, props, region }: SharedCase) {
  const components = componentsFor(region);

  const editorRender = (
    components.editor as unknown as Record<string, RenderEntry>
  )[name]?.render;
  const publicRender = (
    components.public as unknown as Record<string, RenderEntry>
  )[name]?.render;

  if (!editorRender || !publicRender) {
    throw new Error(`${name} is missing from one of the render configs`);
  }

  const defaults = BLOCK_DEFAULT_PROPS[name];

  return {
    editorHtml: renderThrough(
      editorRender,
      props,
      { ...PUCK, dragRef: () => undefined },
      defaults,
    ),
    publicHtml: renderThrough(publicRender, props),
  };
}

/**
 * The two render paths of a case, named so a failing assertion says which one
 * disagreed.
 */
function pathsOf({ editorHtml, publicHtml }: ReturnType<typeof renderCase>) {
  return [
    ["canvas", editorHtml],
    ["page", publicHtml],
  ] as const;
}

describe("consolidated Puck render pipeline", () => {
  const assertParity = (testCase: SharedCase) => {
    const { editorHtml, publicHtml } = renderCase(testCase);

    expect(editorHtml).not.toBe("");
    expect(publicHtml).toBe(editorHtml);
  };

  it.each(SHARED_CASES)(
    "$name renders identical markup in the editor and public configs",
    assertParity,
  );

  it("renders a responsive Image identically in the editor and public configs", () => {
    const rendered = renderCase({
      name: "Image",
      props: {
        image: {
          src: "/media/default/picked/1/original",
          alt: "Picked cover",
          width: 1600,
          height: 900,
          loading: "eager",
          objectFit: "contain",
          blurDataURL: "data:image/webp;base64,abc",
        },
        styles: { base: { size: { desktop: { width: "50%" } } } },
      },
    });

    expect(rendered.publicHtml).toBe(rendered.editorHtml);

    for (const [path, markup] of pathsOf(rendered)) {
      renderIntoDom(markup);
      const root = document.querySelector(".puck-block-root") as HTMLElement;
      const img = root.querySelector("img")!;

      expect(root.tagName, `Image root on the ${path}`).toBe("DIV");
      expect(root.querySelectorAll("img")).toHaveLength(1);
      expect(img.getAttribute("srcset"), `Image srcset on the ${path}`).toContain(
        "/_next/image",
      );
      expect(img.getAttribute("sizes"), `Image sizes on the ${path}`).toBe(
        "50vw",
      );
      expect(img.getAttribute("width"), `Image width on the ${path}`).toBe(
        "1600",
      );
      expect(img.getAttribute("height"), `Image height on the ${path}`).toBe(
        "900",
      );
      expect(img.getAttribute("loading"), `Image loading on the ${path}`).toBe(
        "eager",
      );
      expect(
        img.getAttribute("fetchpriority"),
        `Image fetch priority on the ${path}`,
      ).toBe("high");
      expect(img.style.objectFit, `Image object fit on the ${path}`).toBe(
        "contain",
      );
      expect(
        img.getAttribute("style"),
        `Image blur placeholder on the ${path}`,
      ).toContain("background-image");
    }
  });

  const MINIMAL_CASES: SharedCase[] = [
    {
      name: "Container",
      props: { items: SlotStub },
    },
    {
      name: "Image",
      props: {},
    },
    {
      name: "Form",
      props: {},
    },
    {
      name: "Separator",
      props: {},
    },
    {
      name: "Icon",
      props: {},
    },
    {
      name: "Heading",
      props: {},
    },
    {
      name: "Text",
      props: {},
    },
    {
      name: "Button",
      props: {},
    },
    {
      name: "LinkList",
      region: "FOOTER",
      props: {},
    },
    {
      name: "TopBar",
      region: "HEADER",
      props: { content: SlotStub },
    },
    {
      name: "SearchBar",
      region: "HEADER",
      props: {},
    },
  ];

  it.each(MINIMAL_CASES)(
    "$name renders identical markup from default props in editor and public configs",
    assertParity,
  );

  it.each([
    { name: "Heading", props: { text: "" } },
    { name: "Text", props: { text: "" } },
  ] satisfies SharedCase[])(
    "$name renders the same empty container in both configs",
    (testCase) => {
      const { editorHtml, publicHtml } = renderCase(testCase);

      expect(editorHtml).toBe(publicHtml);
      expect(editorHtml).toContain("puck-rich-text");
      expect(editorHtml).not.toContain("data-placeholder");
    },
  );

  it("renders paired line-height defaults and overrides identically in both configs", () => {
    const { editorHtml, publicHtml } = renderCase({
      name: "Heading",
      props: {
        text: "Hello",
        styles: {
          base: {
            typography: {
              desktop: { fontSize: "1.5rem" },
              tablet: { fontSize: "3.75rem", lineHeight: "1.4" },
            },
          },
        },
      },
    });

    expect(editorHtml).toContain("--lh-d:1.333");
    expect(editorHtml).toContain("--lh-t:1.4");
    expect(publicHtml).toBe(editorHtml);
  });

  it("renders a Button that caps its natural width identically in both configs", () => {
    // The Button's block base width must not be replaced by the implied fill in
    // either path: the canvas and the page read the same width function.
    const { editorHtml, publicHtml } = renderCase({
      name: "Button",
      props: {
        button: {
          link: {
            type: "external",
            url: "https://example.com/",
            label: "Example",
          },
        },
        styles: { base: { size: { desktop: { maxWidth: "30rem" } } } },
      },
    });

    expect(editorHtml).toContain("--w-d:fit-content");
    expect(editorHtml).not.toContain("--w-d:100%");
    expect(publicHtml).toBe(editorHtml);
  });

  /**
   * The block root is the containing block for absolutely positioned
   * descendants. Puck sets `position: relative` on that node while editing, so
   * the published page needs the declaration too; otherwise the same child
   * resolves against a different box in each path.
   */
  it.each(SHARED_CASES)(
    "$name block root is position: relative in the canvas and on the page",
    (testCase) => {
      for (const [path, markup] of pathsOf(renderCase(testCase))) {
        const { root, position } = renderIntoDom(markup);

        expect(root.classList.contains("puck-block-root")).toBe(true);
        expect(
          position,
          `${testCase.name} root on the ${path} must be the containing block`,
        ).toBe("relative");
      }
    },
  );

  it("resolves an absolutely positioned descendant against the block root in both paths", () => {
    const rendered = renderCase({
      name: "Container",
      props: {
        items: AbsoluteChildSlot,
        styles: {
          base: { spacing: { desktop: { paddingTop: "40px" } } },
        },
      },
    });

    for (const [path, markup] of pathsOf(rendered)) {
      const { root } = renderIntoDom(markup);
      const child = root.querySelector("[data-abs-child]");

      expect(child, `no absolute child on the ${path}`).not.toBeNull();
      expect(
        positionedAncestor(child!),
        `absolute child on the ${path} resolved against a different box`,
      ).toBe(root);
    }
  });

  it("assigns the shared defaults entry to every editor component", () => {
    const editorConfigs = [
      pageEditorConfig,
      editorConfigForRegion("HEADER"),
      editorConfigForRegion("FOOTER"),
      getTemplateEditorConfig("POST_DETAIL"),
      getTemplateEditorConfig("PRODUCT_DETAIL"),
    ];

    type EditorComponent = { defaultProps?: object };
    const editorComponents = new Map<string, EditorComponent>();

    for (const config of editorConfigs) {
      for (const [name, component] of Object.entries(config.components)) {
        editorComponents.set(name, component as unknown as EditorComponent);
      }
    }

    for (const [name, defaults] of Object.entries(BLOCK_DEFAULT_PROPS)) {
      expect(
        editorComponents.get(name),
        `${name} is missing from the editor configs`,
      ).toBeDefined();
      // Identity, not deep equality: a component that restates the literal
      // would build a second object and silently diverge from the public
      // render defaults.
      expect(
        editorComponents.get(name)?.defaultProps,
        `${name} does not use the shared defaults entry`,
      ).toBe(defaults);
    }

    for (const [name, component] of editorComponents) {
      if (name in BLOCK_DEFAULT_PROPS) continue;

      expect(
        component?.defaultProps,
        `${name} keeps a private default outside BLOCK_DEFAULT_PROPS`,
      ).toBeUndefined();
    }
  });

  describe("Separator decoration surface", () => {
    const decoratedSeparatorStyles: PuckStyles = {
      base: {
        layout: { desktop: { display: "flex" }, cssId: "divider" },
        size: { desktop: { width: "50%", height: "4px" } },
        spacing: { desktop: { marginTop: "12px", marginLeft: "auto" } },
        decoration: {
          desktop: {
            opacity: "0.8",
            backgroundColor: "rgb(255, 0, 0)",
            borderTopWidth: "3px",
            borderStyle: "solid",
            borderColor: "rgb(0, 0, 0)",
            borderTopLeftRadius: "4px",
          },
          tablet: { backgroundColor: "rgb(0, 255, 0)" },
          mobile: { backgroundColor: "rgb(10, 20, 30)" },
        },
      },
      states: {
        hover: {
          decoration: {
            values: { desktop: { backgroundColor: "rgb(0, 0, 255)" } },
            transitionDuration: 0.3,
          },
        },
      },
    };

    it("renders default and decorated Separators identically in editor and public configs", () => {
      for (const props of [{}, { styles: decoratedSeparatorStyles }]) {
        const rendered = renderCase({ name: "Separator", props });

        expect(rendered.editorHtml).not.toBe("");
        expect(rendered.publicHtml).toBe(rendered.editorHtml);
      }
    });

    const lineOf = (root: HTMLElement) =>
      root.firstElementChild as HTMLElement;

    it("puts decoration on the inner rule and keeps the root box, layout, animation and CSS ID", () => {
      const rendered = renderCase({
        name: "Separator",
        props: {
          styles: decoratedSeparatorStyles,
          animation: { preset: "bounce" },
        },
      });

      for (const [path, markup] of pathsOf(rendered)) {
        const { root } = renderIntoDom(markup);
        const line = lineOf(root);

        expect(root.classList.contains("puck-dim"), path).toBe(true);
        expect(root.classList.contains("puck-deco"), path).toBe(false);
        expect(root.classList.contains("puck-anim-bounce"), path).toBe(true);
        expect(root.id, path).toBe("divider");
        expect(root.style.getPropertyValue("--disp-d"), path).toBe("flex");
        expect(root.style.getPropertyValue("--w-d"), path).toBe("50%");
        expect(root.style.getPropertyValue("--mt-d"), path).toBe("12px");
        expect(root.style.getPropertyValue("--bgc-d"), path).toBe("");

        expect(line, path).not.toBeNull();
        expect(line.classList.contains("puck-deco"), path).toBe(true);
        expect(line.style.getPropertyValue("--bgc-d"), path).toBe(
          "rgb(255, 0, 0)",
        );
        expect(line.style.getPropertyValue("--bgc-t"), path).toBe(
          "rgb(0, 255, 0)",
        );
        expect(line.style.getPropertyValue("--bgc-m"), path).toBe(
          "rgb(10, 20, 30)",
        );
        expect(line.style.getPropertyValue("--op-d"), path).toBe("0.8");
        expect(line.style.getPropertyValue("--btw-d"), path).toBe("3px");
        expect(line.style.getPropertyValue("--rtl-d"), path).toBe("4px");
        expect(line.style.getPropertyValue("--bgc-h-d"), path).toBe("");
        expect(line.style.getPropertyValue("--deco-transition-duration"), path).toBe(
          "",
        );
        expect(root.hasAttribute("data-puck-state"), path).toBe(false);
        expect(line.hasAttribute("data-puck-state"), path).toBe(false);
      }
    });

    it("declares the line's starting look after the decoration reset as variables only", () => {
      const rules = readPuckBaseRules();
      const resetIndex = rules.findIndex(
        (rule) => rule.selector === ".puck-deco" && !rule.media,
      );
      const lineIndex = rules.findIndex(
        (rule) => rule.selector === ".puck-separator-line" && !rule.media,
      );

      expect(resetIndex).toBeGreaterThanOrEqual(0);
      expect(lineIndex).toBeGreaterThan(resetIndex);

      const rule = rules[lineIndex];
      expect(Object.fromEntries(declarations(rule))).toEqual({
        "--bgc-d": "var(--border)",
      });

      for (const [property, value] of declarations(rule)) {
        expect(property.startsWith("--")).toBe(true);
        expect(value).not.toContain("!important");
      }
    });

    it("keeps the default width and 2px weight when a size property is reset", () => {
      const rendered = renderCase({
        name: "Separator",
        props: {
          styles: { base: { size: { desktop: { width: "50%" } } } },
        },
      });

      for (const [path, markup] of pathsOf(rendered)) {
        const { root } = renderIntoDom(markup);

        expect(root.style.getPropertyValue("--w-d"), path).toBe("50%");
        expect(root.style.getPropertyValue("--h-d"), path).toBe("2px");
      }
    });

    it("computes the default line colour to the theme border and lets an authored colour win", () => {
      if (!styleHost) throw new Error("style host is not installed");

      styleHost.style.setProperty("--border", "rgb(12, 34, 56)");

      try {
        const defaultRendered = renderCase({ name: "Separator", props: {} });

        for (const [path, markup] of pathsOf(defaultRendered)) {
          const { root } = renderIntoDom(markup);

          expect(
            window.getComputedStyle(lineOf(root)).backgroundColor,
            `default Separator line on the ${path}`,
          ).toBe("rgb(12, 34, 56)");
        }

        const decorated = renderCase({
          name: "Separator",
          props: { styles: decoratedSeparatorStyles },
        });

        for (const [path, markup] of pathsOf(decorated)) {
          const { root } = renderIntoDom(markup);
          const style = window.getComputedStyle(lineOf(root));

          expect(style.backgroundColor, path).toBe("rgb(255, 0, 0)");
          expect(style.opacity, path).toBe("0.8");
          expect(style.borderTopWidth, path).toBe("3px");
          expect(style.borderTopColor, path).toBe("rgb(0, 0, 0)");
          expect(style.borderTopLeftRadius, path).toBe("4px");
        }
      } finally {
        styleHost.style.removeProperty("--border");
      }
    });
  });

  it("emits no editor-only layout classes for the Container", () => {
    const config = renderConfigForRegion("HEADER");
    const sharedCase = SHARED_CASES.find((entry) => entry.name === "Container");

    if (!sharedCase) throw new Error("Container case is missing");

    const render = config.components.Container.render as unknown as (
      props: Record<string, unknown>,
    ) => React.ReactNode;

    const editorHtml = renderThrough(render, sharedCase.props, {
      ...PUCK,
      isEditing: true,
    });
    const publicHtml = renderThrough(render, sharedCase.props);

    expect(editorHtml).not.toContain("flex-1");
    expect(publicHtml).not.toContain("flex-1");
    expect(editorHtml).toBe(publicHtml);
  });

  it.each([
    ["Flex", "flex"],
    ["Grid", "grid"],
  ] as const)(
    "renders a Container from what a retired %s document held",
    (retiredType, display) => {
      // The stored node carried no layout: its display came from the block's
      // defaults. The migration writes that mode into the document, and the
      // surviving Container must render the same mode from it.
      const migrated = migrateStyleBase(
        migrateLayoutBlocks({
          root: { props: {} },
          content: [
            {
              type: retiredType,
              props: {
                id: `${display}-1`,
                items: [],
                styles: { base: { spacing: { desktop: { paddingTop: "12px" } } } },
              },
            },
          ],
        }).data,
      );
      const node = migrated.data.content[0];

      if (!node) throw new Error("the migrated node is missing");

      const { editorHtml, publicHtml } = renderCase({
        name: "Container",
        props: { ...node.props, items: SlotStub },
      });

      expect(editorHtml).toContain(`--disp-d:${display}`);
      expect(publicHtml).toBe(editorHtml);
    },
  );

  it("renders Site region blocks through the public Puck render config", () => {
    const client = new QueryClient();
    const footer = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PuckRender
          config={renderConfigForRegion("FOOTER")}
          initialData={{
            root: { props: {} },
            content: [
              {
                type: "LinkList",
                props: {
                  id: "footer-links",
                  content: {
                    title: "Resources",
                    links: [
                      {
                        link: {
                          type: "external",
                          url: "/blog/",
                          label: "Blog",
                        },
                      },
                    ],
                  },
                },
              },
            ],
          }}
        />
      </QueryClientProvider>,
    );
    const header = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PuckRender
          config={renderConfigForRegion("HEADER")}
          initialData={{
            root: { props: {} },
            content: [
              {
                type: "TopBar",
                props: {
                  id: "top-bar",
                  settings: { dismissible: false },
                  content: [
                    {
                      type: "Text",
                      props: { id: "top-bar-text", text: "Sale" },
                    },
                  ],
                },
              },
            ],
          }}
        />
      </QueryClientProvider>,
    );

    expect(footer).toContain(">Resources<");
    expect(footer).toContain('href="/blog"');
    expect(header).toContain("Sale");
  });

  /**
   * The CSS ID is carried by the Layout value and lands on the block's real
   * root, including the Icon's synchronous svg shell.
   */
  it.each(SHARED_CASES)(
    "$name applies an authored CSS ID to the same root in both configs",
    (testCase) => {
      const existingStyles = testCase.props.styles as
        | PuckStyles
        | undefined;
      const existingLayout = existingStyles?.base?.layout as
        | Record<string, unknown>
        | undefined;
      const styles: PuckStyles = {
        ...existingStyles,
        base: {
          ...existingStyles?.base,
          layout: { ...existingLayout, cssId: "testimonials" },
        },
      };
      const rendered = renderCase({
        ...testCase,
        props: { ...testCase.props, styles },
      });

      for (const [path, markup] of pathsOf(rendered)) {
        const { root } = renderIntoDom(markup);

        expect(root.id, `${testCase.name} on the ${path}`).toBe(
          "testimonials",
        );
      }

      expect(rendered.publicHtml).toBe(rendered.editorHtml);
    },
  );

  it("emits no id attribute when no CSS ID is authored", () => {
    const rendered = renderCase({
      name: "Text",
      props: { text: "Hello" },
    });

    for (const [path, markup] of pathsOf(rendered)) {
      const { root } = renderIntoDom(markup);

      expect(
        root.hasAttribute("id"),
        `Text on the ${path} emitted an id`,
      ).toBe(false);
    }
  });

  it("re-normalizes a malformed stored CSS ID", () => {
    const rendered = renderCase({
      name: "Text",
      props: {
        text: "Hello",
        styles: { base: { layout: { cssId: "#Hero 2!" } } },
      },
    });

    expect(renderIntoDom(rendered.publicHtml).root.id).toBe("hero2");
  });

  it("keeps the Container default display when only a CSS ID is authored", () => {
    const rendered = renderCase({
      name: "Container",
      props: {
        items: SlotStub,
        styles: { base: { layout: { cssId: "section" } } },
      },
    });

    for (const [path, markup] of pathsOf(rendered)) {
      const { root } = renderIntoDom(markup);

      expect(root.id, `Container on the ${path}`).toBe("section");
      expect(markup, `Container on the ${path}`).toContain("--disp-d:block");
    }

    expect(rendered.publicHtml).toBe(rendered.editorHtml);
  });

  it("keeps the Top bar default alignment when only a CSS ID is authored", () => {
    const rendered = renderCase({
      name: "TopBar",
      region: "HEADER",
      props: {
        content: SlotStub,
        styles: { base: { layout: { cssId: "bar" } } },
      },
    });

    for (const [path, markup] of pathsOf(rendered)) {
      const { root } = renderIntoDom(markup);

      expect(root.id, `Top bar on the ${path}`).toBe("bar");
      expect(markup, `Top bar on the ${path}`).toContain("--ai-d:center");
    }
  });

  /**
   * Brand, Copyright and NavbarBlock read Installation settings or resolve CMS
   * links on the public path, so they are outside the two configs above. Their
   * shared pure render still receives the Layout value on both paths.
   */
  it.each([
    {
      name: "Brand",
      render: renderBrandBlock,
      props: {
        content: { showSiteName: true, customText: "Acme" },
        styles: { base: { layout: { cssId: "brand" } } },
      },
    },
    {
      name: "Copyright",
      render: renderCopyrightBlock,
      props: {
        content: { showYear: false },
        siteName: "Acme",
        styles: { base: { layout: { cssId: "copyright" } } },
      },
    },
    {
      name: "NavbarBlock",
      render: renderNavbarBlock,
      props: {
        content: {
          items: [
            { type: "link", label: "Home", link: { label: "Home", href: "/" } },
          ],
        },
        styles: { base: { layout: { cssId: "navigation" } } },
      },
    },
  ] as Array<{
    name: string;
    render: (props: Record<string, unknown>) => React.ReactNode;
    props: Record<string, unknown>;
  }>)(
    "$name applies its CSS ID in both the editor and the public renderer",
    ({ render, props }) => {
      const canvasHtml = renderToStaticMarkup(
        render({ ...props, editing: true, dragRef: () => undefined }),
      );
      const publicHtml = renderToStaticMarkup(
        render({ ...props, editing: false }),
      );
      const expected = (
        (props.styles as PuckStyles).base?.layout as { cssId: string }
      ).cssId;

      expect(renderIntoDom(canvasHtml).root.id).toBe(expected);
      expect(renderIntoDom(publicHtml).root.id).toBe(expected);
    },
  );
});
