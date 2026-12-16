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
import { resolveStyleGroups } from "../utils/style-tree";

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

const canonicalStyles = { base: STYLE_GROUPS };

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
  it("reads the legacy top-level responsive style props", () => {
    expect(resolveStyleGroups(STYLE_GROUPS)).toEqual(STYLE_GROUPS);
  });

  it("reads the canonical styles.base groups", () => {
    expect(resolveStyleGroups({ styles: canonicalStyles })).toEqual(
      STYLE_GROUPS,
    );
  });

  it("prefers each canonical base group over its legacy counterpart", () => {
    const canonicalDecoration = {
      desktop: { backgroundColor: "var(--primary)" },
    };

    expect(
      resolveStyleGroups({
        ...STYLE_GROUPS,
        styles: { base: { decoration: canonicalDecoration } },
      }),
    ).toEqual({
      ...STYLE_GROUPS,
      decoration: canonicalDecoration,
    });
  });

  it("keeps the legacy group when only another group is canonical", () => {
    const canonicalSpacing = {
      desktop: { marginTop: "4px" },
    };

    expect(
      resolveStyleGroups({
        ...STYLE_GROUPS,
        styles: { base: { spacing: canonicalSpacing } },
      }),
    ).toEqual({
      ...STYLE_GROUPS,
      spacing: canonicalSpacing,
    });
  });
});

type ParityCase = {
  name: string;
  legacyProps: Record<string, unknown>;
  region?: "HEADER" | "FOOTER";
  canonicalProps?: Record<string, unknown>;
};

const STYLE_PARITY_CASES: ParityCase[] = [
  {
    name: "Container",
    legacyProps: {
      items: SlotStub,
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
      typography: STYLE_GROUPS.typography,
      decoration: STYLE_GROUPS.decoration,
    },
    canonicalProps: { items: SlotStub, styles: canonicalStyles },
  },
  {
    name: "Form",
    legacyProps: {
      form: { id: "", content: null, gtmEventName: "" },
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
    },
    canonicalProps: {
      form: { id: "", content: null, gtmEventName: "" },
      styles: canonicalStyles,
    },
  },
  {
    name: "Separator",
    legacyProps: {
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
    },
    canonicalProps: { styles: canonicalStyles },
  },
  {
    name: "Heading",
    legacyProps: {
      text: "Hello",
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
      typography: STYLE_GROUPS.typography,
      decoration: STYLE_GROUPS.decoration,
    },
    canonicalProps: { text: "Hello", styles: canonicalStyles },
  },
  {
    name: "Text",
    legacyProps: {
      text: "Hello",
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
      typography: STYLE_GROUPS.typography,
      decoration: STYLE_GROUPS.decoration,
    },
    canonicalProps: { text: "Hello", styles: canonicalStyles },
  },
  {
    name: "Button",
    legacyProps: {
      button: {
        link: {
          type: "external",
          url: "https://example.com/",
          label: "Example",
        },
      },
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
      typography: STYLE_GROUPS.typography,
      decoration: STYLE_GROUPS.decoration,
    },
    canonicalProps: {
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
    legacyProps: {
      image: { src: "/cover.png", alt: "Cover" },
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
      decoration: STYLE_GROUPS.decoration,
    },
    canonicalProps: {
      image: { src: "/cover.png", alt: "Cover" },
      styles: canonicalStyles,
    },
  },
  {
    name: "LinkList",
    region: "FOOTER",
    legacyProps: {
      content: {
        title: "Resources",
        links: [
          { link: { type: "external", url: "/blog/", label: "Blog" } },
        ],
      },
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
      typography: STYLE_GROUPS.typography,
    },
    canonicalProps: {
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
    legacyProps: {
      content: SlotStub,
      settings: { dismissible: false },
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
      decoration: STYLE_GROUPS.decoration,
    },
    canonicalProps: {
      content: SlotStub,
      settings: { dismissible: false },
      styles: canonicalStyles,
    },
  },
  {
    name: "SearchBar",
    region: "HEADER",
    legacyProps: {
      content: { placeholder: "Search", variant: "inline" },
      layout: STYLE_GROUPS.layout,
      size: STYLE_GROUPS.size,
      spacing: STYLE_GROUPS.spacing,
      decoration: STYLE_GROUPS.decoration,
    },
    canonicalProps: {
      content: { placeholder: "Search", variant: "inline" },
      styles: canonicalStyles,
    },
  },
];

describe("style tree render parity", () => {
  it.each(STYLE_PARITY_CASES)(
    "$name renders the same styles from legacy props and styles.base in editor and public paths",
    (testCase) => {
      const { legacyProps, canonicalProps = {}, name, region } = testCase;

      const legacy = renderCase(name, legacyProps, region);
      const canonical = renderCase(name, canonicalProps, region);

      expect(legacy.publicHtml).toBe(legacy.editorHtml);
      expect(canonical.publicHtml).toBe(canonical.editorHtml);
      expect(canonical.publicHtml).toBe(legacy.publicHtml);
    },
  );
});

describe("style tree direct render paths", () => {
  it("renders a Container from styles.base with the same markup as legacy props", () => {
    const baseProps = {
      items: SlotStub,
    };
    const legacy = renderCase("Container", {
      ...baseProps,
      ...STYLE_GROUPS,
    });
    const canonical = renderCase("Container", {
      ...baseProps,
      styles: canonicalStyles,
    });

    expect(canonical.publicHtml).toContain("--bgc-d:var(--accent)");
    expect(canonical.publicHtml).toContain("--fs-d:1.25rem");
    expect(canonical.publicHtml).toContain("--pt-d:12px");
    expect(canonical.publicHtml).toContain("--disp-d:flex");
    expect(canonical.publicHtml).toContain('id="styled-node"');
    expect(canonical.publicHtml).toBe(legacy.publicHtml);
  });

  it.each([
    {
      name: "Brand",
      legacy: {
        content: { customText: "Acme" },
        siteName: "Acme",
        layout: STYLE_GROUPS.layout,
        size: STYLE_GROUPS.size,
        spacing: STYLE_GROUPS.spacing,
        typography: STYLE_GROUPS.typography,
      },
      canonical: {
        content: { customText: "Acme" },
        siteName: "Acme",
        styles: canonicalStyles,
      },
      render: renderBrandBlock,
      expected: ["--fs-d:1.25rem", "--pt-d:12px", "--disp-d:flex"],
    },
    {
      name: "Copyright",
      legacy: {
        content: { showYear: false },
        siteName: "Acme",
        layout: STYLE_GROUPS.layout,
        size: STYLE_GROUPS.size,
        spacing: STYLE_GROUPS.spacing,
        typography: STYLE_GROUPS.typography,
      },
      canonical: {
        content: { showYear: false },
        siteName: "Acme",
        styles: canonicalStyles,
      },
      render: renderCopyrightBlock,
      expected: ["--fs-d:1.25rem", "--pt-d:12px", "--disp-d:flex"],
    },
    {
      name: "NavbarBlock",
      legacy: {
        content: {
          items: [
            {
              type: "link",
              label: "Home",
              link: { label: "Home", href: "/" },
            },
          ],
        },
        layout: STYLE_GROUPS.layout,
        size: STYLE_GROUPS.size,
        spacing: STYLE_GROUPS.spacing,
        decoration: STYLE_GROUPS.decoration,
      },
      canonical: {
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
    legacy: Record<string, unknown>;
    canonical: Record<string, unknown>;
    render: (props: Record<string, unknown>) => React.ReactNode;
    expected: string[];
  }>)(
    "$name renders the same styles from styles.base in its pure render",
    ({ legacy, canonical, render, expected }) => {
      const legacyHtml = renderToStaticMarkup(render(legacy));
      const canonicalHtml = renderToStaticMarkup(render(canonical));

      for (const value of expected) {
        expect(canonicalHtml).toContain(value);
      }

      expect(canonicalHtml).toContain('id="styled-node"');
      expect(canonicalHtml).toBe(legacyHtml);
    },
  );

  it("renders the document root from styles.base with the same styles as legacy props", () => {
    const legacyHtml = renderToStaticMarkup(
      renderRoot({
        children: <span data-child="true" />,
        size: STYLE_GROUPS.size,
        spacing: STYLE_GROUPS.spacing,
        layout: STYLE_GROUPS.layout,
        decoration: STYLE_GROUPS.decoration,
      }),
    );
    const canonicalHtml = renderToStaticMarkup(
      renderRoot({
        children: <span data-child="true" />,
        styles: canonicalStyles,
      }),
    );

    expect(canonicalHtml).toContain("--bgc-d:var(--accent)");
    expect(canonicalHtml).toContain("--pt-d:12px");
    expect(canonicalHtml).toContain("--w-d:42rem");
    expect(canonicalHtml).toContain("--disp-d:flex");
    expect(canonicalHtml).toContain("puck-deco");
    expect(canonicalHtml).toBe(legacyHtml);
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
