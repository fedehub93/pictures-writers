// @vitest-environment happy-dom
import type { PuckContext } from "@puckeditor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

/**
 * Lucide's `DynamicIcon` loads lazily, so static markup would have no root to
 * assert on. The block only forwards props to this primitive; a plain `svg`
 * keeps the assertion on the element the block owns.
 */
vi.mock("@/shared/ui/icon-picker", () => ({
  Icon: ({
    name: _name,
    ...props
  }: { name?: string } & React.SVGProps<SVGSVGElement>) => <svg {...props} />,
}));

import { config as pageEditorConfig } from "../config";
import { editorConfigForRegion } from "../region/editor-config";
import { renderConfigForRegion } from "../region/render-config";
import { renderComponentConfigs } from "../render-config";
import { BLOCK_DEFAULT_PROPS } from "../blocks/defaults";
import { mergePropsWithDefaults } from "../lib/merge-props";

import { renderBrandBlock } from "../blocks/Brand/render";
import { renderCopyrightBlock } from "../blocks/Copyright/render";
import { renderNavbarBlock } from "../blocks/NavbarBlock/render";

/**
 * The CSS ID is carried by the Layout value and rendered on the block's real
 * root. The editor canvas and the public page must produce the same element,
 * with an id only when the author set one.
 */
const PUBLIC_PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

const CANVAS_PUCK: PuckContext = {
  ...PUBLIC_PUCK,
  isEditing: true,
  dragRef: () => undefined,
};

const SlotStub = ({
  id,
  className,
  style,
}: {
  id?: string;
  className?: string;
  style?: React.CSSProperties;
}) => <div id={id} data-slot="stub" className={className} style={style} />;

type SharedCase = {
  name: string;
  props: Record<string, unknown>;
  region?: "HEADER" | "FOOTER";
};

const SHARED_CASES: SharedCase[] = [
  { name: "Container", props: { items: SlotStub } },
  { name: "Image", props: {} },
  { name: "Form", props: {} },
  { name: "Separator", props: {} },
  { name: "Icon", props: {} },
  { name: "Heading", props: { text: "Hello" } },
  { name: "Text", props: { text: "Hello" } },
  { name: "Button", props: {} },
  {
    name: "LinkList",
    region: "FOOTER",
    props: {
      content: {
        title: "Resources",
        links: [{ link: { type: "external", url: "/blog/", label: "Blog" } }],
      },
    },
  },
  { name: "TopBar", region: "HEADER", props: { content: SlotStub } },
  { name: "SearchBar", region: "HEADER", props: {} },
];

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

type RenderEntry = {
  render: (props: Record<string, unknown>) => React.ReactNode;
};

function renderThrough(
  render: (props: Record<string, unknown>) => React.ReactNode,
  props: Record<string, unknown>,
  puck: PuckContext,
  defaults?: object,
) {
  const resolvedProps = defaults
    ? mergePropsWithDefaults(defaults, props)
    : props;

  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      {render({ ...resolvedProps, id: "css-id-test", puck })}
    </QueryClientProvider>,
  );
}

function rootOf(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html;

  return host.firstElementChild as HTMLElement | null;
}

function renderWithIds({ name, props, region }: SharedCase) {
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

  const authored = {
    ...props,
    layout: { desktop: { display: "flex" }, cssId: "testimonials" },
  };

  return {
    editorHtml: renderThrough(
      editorRender,
      authored,
      CANVAS_PUCK,
      BLOCK_DEFAULT_PROPS[name],
    ),
    publicHtml: renderThrough(publicRender, authored, PUBLIC_PUCK),
  };
}

describe("the CSS ID on a block root", () => {
  it.each(SHARED_CASES)(
    "$name emits its CSS ID on the same root in the canvas and on the page",
    (testCase) => {
      const { editorHtml, publicHtml } = renderWithIds(testCase);

      expect(rootOf(editorHtml)?.id).toBe("testimonials");
      expect(rootOf(publicHtml)?.id).toBe("testimonials");

      // Top bar carries an editor-only public marker, so its markup differs
      // by that class; every other block is identical on both paths.
      if (testCase.name !== "TopBar") {
        expect(publicHtml).toBe(editorHtml);
      }
    },
  );

  it("emits no id attribute when no CSS ID is authored", () => {
    // A document saved before the field existed has no `cssId` at all.
    const editorHtml = renderThrough(
      pageEditorConfig.components.Text.render as unknown as RenderEntry["render"],
      { text: "Hello" },
      CANVAS_PUCK,
      BLOCK_DEFAULT_PROPS.Text,
    );
    const publicHtml = renderThrough(
      renderComponentConfigs.Text!.render as unknown as RenderEntry["render"],
      { text: "Hello" },
      PUBLIC_PUCK,
    );

    expect(rootOf(editorHtml)!.hasAttribute("id")).toBe(false);
    expect(rootOf(publicHtml)!.hasAttribute("id")).toBe(false);
    expect(publicHtml).toBe(editorHtml);
  });

  it("re-normalizes a malformed stored value before emitting it", () => {
    const html = renderThrough(
      renderComponentConfigs.Text!.render as unknown as RenderEntry["render"],
      {
        text: "Hello",
        layout: { desktop: {}, cssId: "#Hero 2!" },
      },
      PUBLIC_PUCK,
    );

    expect(rootOf(html)?.id).toBe("hero2");
  });

  it.each([
    {
      name: "Brand",
      render: renderBrandBlock,
      props: {
        content: { showSiteName: true, customText: "Acme" },
        layout: { cssId: "brand" },
      },
    },
    {
      name: "Copyright",
      render: renderCopyrightBlock,
      props: {
        content: { showYear: false },
        siteName: "Acme",
        layout: { cssId: "copyright" },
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
        layout: { cssId: "navigation" },
      },
    },
  ])(
    "$name applies its CSS ID in both the editor and the public renderer",
    ({ render, props }) => {
      const canvasHtml = renderToStaticMarkup(
        render({ ...props, editing: true, dragRef: () => undefined } as never),
      );
      const publicHtml = renderToStaticMarkup(
        render({ ...props, editing: false } as never),
      );

      expect(rootOf(canvasHtml)?.id).toBe(
        (props.layout as { cssId: string }).cssId,
      );
      expect(rootOf(publicHtml)?.id).toBe(
        (props.layout as { cssId: string }).cssId,
      );
    },
  );
});
