import type { PuckContext, SlotComponent } from "@puckeditor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  BLOCK_DEFAULT_PROPS,
  BRAND_DEFAULT_PROPS,
  COPYRIGHT_DEFAULT_PROPS,
  TOP_BAR_DEFAULT_PROPS,
} from "../blocks/defaults";
import { renderBrandBlock } from "../blocks/Brand/render";
import { renderButtonBlock } from "../blocks/Button/render";
import { renderCopyrightBlock } from "../blocks/Copyright/render";
import { renderNavbarBlock } from "../blocks/NavbarBlock/render";
import { renderTopBarBlock } from "../blocks/TopBar/render";
import { renderRoot } from "../root/render";
import { pageRenderConfig } from "../render-config";
import { config as pageEditorConfig } from "../config";
import { editorConfigForRegion } from "../region/editor-config";
import { renderConfigForRegion } from "../region/render-config";
import { mergePropsWithDefaults } from "../lib/merge-props";
import { resolveStyleGroups, type PuckStyles } from "../utils/style-tree";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

const SlotStub: SlotComponent = (props) => (
  <div
    id={props?.id}
    data-slot="stub"
    className={props?.className}
    style={props?.style}
  />
);

const STYLE_GROUPS = {
  layout: {
    desktop: { display: "flex" },
    tablet: { justifyContent: "center" },
    cssId: "styled-node",
  },
  size: {
    desktop: { width: "42rem", maxWidth: "100%" },
    mobile: { width: "100%" },
  },
  spacing: {
    desktop: { paddingTop: "12px", marginBottom: "8px" },
    tablet: { paddingTop: "8px" },
  },
  typography: {
    desktop: { fontSize: "1.25rem", fontWeight: "600" },
    mobile: { fontSize: "1rem" },
  },
  decoration: {
    desktop: { backgroundColor: "var(--accent)" },
    tablet: { borderTopWidth: "1px" },
  },
} as const;

const canonicalStyles: PuckStyles = { base: STYLE_GROUPS };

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
      {render({ ...resolvedProps, id: "style-test", puck })}
    </QueryClientProvider>,
  );
}

type RenderEntry = {
  render: (props: Record<string, unknown>) => React.ReactNode;
};

function componentsFor(region?: "HEADER" | "FOOTER") {
  if (region) {
    return {
      editor: editorConfigForRegion(region).components,
      public: renderConfigForRegion(region).components,
    };
  }

  return {
    editor: pageEditorConfig.components,
    public: pageRenderConfig.components,
  };
}

function renderCase(
  name: string,
  props: Record<string, unknown>,
  region?: "HEADER" | "FOOTER",
) {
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

describe("resolveStyleGroups", () => {
  it("reads the canonical styles.base groups", () => {
    expect(resolveStyleGroups(canonicalStyles)).toEqual(STYLE_GROUPS);
  });

  it("ignores a legacy top-level style shape", () => {
    const legacy = { ...STYLE_GROUPS } as unknown as PuckStyles;

    expect(resolveStyleGroups(legacy)).toEqual({
      layout: undefined,
      size: undefined,
      spacing: undefined,
      typography: undefined,
      decoration: undefined,
    });
  });
});

type ParityCase = {
  name: string;
  props: Record<string, unknown>;
  region?: "HEADER" | "FOOTER";
};

const STYLE_PARITY_CASES: ParityCase[] = [
  {
    name: "Container",
    props: { items: SlotStub, styles: canonicalStyles },
  },
  {
    name: "Form",
    props: {
      form: { id: "", content: null, gtmEventName: "" },
      styles: canonicalStyles,
    },
  },
  {
    name: "Separator",
    props: { styles: canonicalStyles },
  },
  {
    name: "Heading",
    props: { text: "Hello", styles: canonicalStyles },
  },
  {
    name: "Text",
    props: { text: "Hello", styles: canonicalStyles },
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
      styles: canonicalStyles,
    },
  },
  {
    name: "Image",
    props: {
      image: { src: "/cover.png", alt: "Cover" },
      styles: canonicalStyles,
    },
  },
  {
    name: "LinkList",
    region: "FOOTER",
    props: {
      content: {
        title: "Resources",
        links: [
          { link: { type: "external", url: "/blog/", label: "Blog" } },
        ],
      },
      styles: canonicalStyles,
    },
  },
  {
    name: "TopBar",
    region: "HEADER",
    props: {
      content: SlotStub,
      settings: { dismissible: false },
      styles: canonicalStyles,
    },
  },
  {
    name: "SearchBar",
    region: "HEADER",
    props: {
      content: { placeholder: "Search", variant: "inline" },
      styles: canonicalStyles,
    },
  },
];

describe("style tree render parity", () => {
  it.each(STYLE_PARITY_CASES)(
    "$name renders saved styles.base identically in editor and public paths",
    ({ name, props, region }) => {
      const rendered = renderCase(name, props, region);

      expect(rendered.publicHtml).toBe(rendered.editorHtml);
      expect(rendered.publicHtml).toContain("--disp-d:flex");
      expect(rendered.publicHtml).toContain("--w-d:42rem");
      expect(rendered.publicHtml).toContain("--pt-d:12px");
    },
  );
});

describe("style tree direct render paths", () => {
  it("renders a Container from styles.base", () => {
    const rendered = renderCase("Container", {
      items: SlotStub,
      styles: canonicalStyles,
    });

    expect(rendered.publicHtml).toContain("--bgc-d:var(--accent)");
    expect(rendered.publicHtml).toContain("--fs-d:1.25rem");
    expect(rendered.publicHtml).toContain("--pt-d:12px");
    expect(rendered.publicHtml).toContain("--w-d:42rem");
    expect(rendered.publicHtml).toContain("--disp-d:flex");
    expect(rendered.publicHtml).toContain('id="styled-node"');
  });

  it.each([
    {
      name: "Brand",
      props: {
        content: { customText: "Acme" },
        siteName: "Acme",
        styles: canonicalStyles,
      },
      render: renderBrandBlock,
      expected: ["--fs-d:1.25rem", "--pt-d:12px", "--disp-d:flex"],
    },
    {
      name: "Copyright",
      props: {
        content: { showYear: false },
        siteName: "Acme",
        styles: canonicalStyles,
      },
      render: renderCopyrightBlock,
      expected: ["--fs-d:1.25rem", "--pt-d:12px", "--disp-d:flex"],
    },
    {
      name: "NavbarBlock",
      props: {
        content: {
          items: [
            {
              type: "link",
              label: "Home",
              link: { label: "Home", href: "/" },
            },
          ],
        },
        styles: canonicalStyles,
      },
      render: renderNavbarBlock,
      expected: ["--bgc-d:var(--accent)", "--pt-d:12px", "--disp-d:flex"],
    },
  ] as Array<{
    name: string;
    props: Record<string, unknown>;
    render: (props: Record<string, unknown>) => React.ReactNode;
    expected: string[];
  }>)(
    "$name renders styles.base in its pure render",
    ({ props, render, expected }) => {
      const html = renderToStaticMarkup(render(props));

      for (const value of expected) {
        expect(html).toContain(value);
      }

      expect(html).toContain('id="styled-node"');
    },
  );

  it("renders the document root from styles.base", () => {
    const html = renderToStaticMarkup(
      renderRoot({
        children: <span data-child="true" />,
        styles: canonicalStyles,
      }),
    );

    expect(html).toContain("--bgc-d:var(--accent)");
    expect(html).toContain("--pt-d:12px");
    expect(html).toContain("--w-d:42rem");
    expect(html).toContain("--disp-d:flex");
    expect(html).toContain("puck-deco");
  });

  it("ignores legacy top-level style props on a block and the document root", () => {
    const legacyStyles = { ...STYLE_GROUPS } as unknown as Record<
      string,
      unknown
    >;
    const { styles: _styles, ...withoutStyles } = legacyStyles;
    const blockHtml = renderCase("Container", {
      items: SlotStub,
      ...withoutStyles,
    }).publicHtml;
    const rootHtml = renderToStaticMarkup(
      renderRoot({
        children: <span data-child="true" />,
        ...withoutStyles,
      } as unknown as Parameters<typeof renderRoot>[0]),
    );

    expect(blockHtml).not.toContain("--disp-d:flex");
    expect(blockHtml).not.toContain("--w-d:42rem");
    expect(blockHtml).not.toContain("--bgc-d:var(--accent)");
    expect(rootHtml).not.toContain("puck-deco");
    expect(rootHtml).not.toContain("--bgc-d:var(--accent)");
    expect(rootHtml).not.toContain("--disp-d:flex");
  });

  it("keeps component defaults beneath authored styles.base groups", () => {
    const brandDefault = renderToStaticMarkup(
      renderBrandBlock({
        ...BRAND_DEFAULT_PROPS,
        siteName: "Acme",
      }),
    );
    const brandAuthored = renderToStaticMarkup(
      renderBrandBlock({
        ...BRAND_DEFAULT_PROPS,
        siteName: "Acme",
        styles: {
          base: {
            typography: { desktop: { fontSize: "2rem" } },
          },
        },
      }),
    );

    expect(brandDefault).toContain("--fs-d:1.125rem");
    expect(brandAuthored).toContain("--fs-d:2rem");
    expect(brandAuthored).not.toContain("--fs-d:1.125rem");

    const copyrightDefault = renderToStaticMarkup(
      renderCopyrightBlock({
        ...COPYRIGHT_DEFAULT_PROPS,
        siteName: "Acme",
      }),
    );
    const copyrightAuthored = renderToStaticMarkup(
      renderCopyrightBlock({
        ...COPYRIGHT_DEFAULT_PROPS,
        siteName: "Acme",
        styles: {
          base: {
            typography: { desktop: { fontSize: "1.5rem" } },
          },
        },
      }),
    );

    expect(copyrightDefault).toContain("--fs-d:0.875rem");
    expect(copyrightAuthored).toContain("--fs-d:1.5rem");
    expect(copyrightAuthored).not.toContain("--fs-d:0.875rem");

    const topBarAuthored = renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        {renderTopBarBlock({
          ...TOP_BAR_DEFAULT_PROPS,
          id: "top-bar",
          content: SlotStub,
          styles: {
            base: {
              ...STYLE_GROUPS,
              decoration: {
                desktop: { backgroundColor: "#ff0000" },
              },
            },
          },
          puck: PUCK,
        })}
      </QueryClientProvider>,
    );

    expect(topBarAuthored).toContain("--bgc-d:#ff0000");
  });

  it("keeps Button Variant defaults beneath authored styles.base groups", () => {
    const html = renderToStaticMarkup(
      renderButtonBlock({
        id: "button",
        button: {
          variant: "ghost",
          link: {
            type: "external",
            url: "https://example.com/",
            label: "Example",
          },
        },
        styles: {
          base: {
            decoration: {
              desktop: { backgroundColor: "#ff0000" },
              mobile: { borderColor: "#00ff00" },
            },
            typography: {
              tablet: { fontSize: "2rem", color: "#0000ff" },
            },
          },
        },
        puck: PUCK,
      }),
    );
    const root = html.slice(0, html.indexOf(">") + 1);

    expect(root).toContain("puck-button-ghost");
    expect(root).toContain("--bgc-d:#ff0000");
    expect(root).toContain("--bc-m:#00ff00");
    expect(root).toContain("--fs-t:2rem");
    expect(root).toContain("--tc-t:#0000ff");
    expect(root).not.toContain("--bgc-h-");
  });
});
