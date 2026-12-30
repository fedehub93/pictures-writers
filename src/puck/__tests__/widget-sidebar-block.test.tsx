// @vitest-environment happy-dom
import type { Metadata, PuckContext } from "@puckeditor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sticky = vi.hoisted(() => ({
  options: [] as { offsetTop?: number; offsetBottom?: number }[],
}));

vi.mock("react-sticky-box", () => ({
  default: () => null,
  useStickyBox: (options: { offsetTop?: number; offsetBottom?: number }) => {
    sticky.options.push(options);
    return () => undefined;
  },
}));

import { config as pageEditorConfig } from "../config";
import { declarations, readPuckBaseRules } from "./helpers/css-rules";
import { SIDEBAR_WIDGETS_COLLECTION } from "../blocks/WidgetSidebar/defaults";
import { renderWidgetSidebarBlock } from "../blocks/WidgetSidebar/render";
import type { SidebarWidgetSnapshot } from "../blocks/WidgetSidebar/types";
import { templateEditorConfig } from "../template/editor-config";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: true,
  dragRef: null,
};

const WIDGETS: SidebarWidgetSnapshot[] = [
  { id: "search", kind: "search" },
  {
    id: "posts",
    kind: "post",
    label: "Latest stories",
    posts: [
      {
        rootId: "post-1",
        slug: "first-story",
        title: "First story",
        imageCover: null,
      },
    ],
  },
  {
    id: "categories",
    kind: "category",
    label: "Topics",
    categories: [{ title: "Craft", slug: "craft" }],
  },
  {
    id: "products",
    kind: "product",
    label: "Shop",
    products: [],
  },
  {
    id: "socials",
    kind: "social",
    label: "Follow us",
    socials: [{ key: "YOUTUBE", url: "https://youtube.example/site" }],
    contactEmail: "hello@example.test",
  },
];

function publicMarkup(
  widgets: SidebarWidgetSnapshot[],
  props: { sticky?: boolean } = {},
) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      {renderWidgetSidebarBlock({
        widgets,
        ...props,
        editing: false,
      })}
    </QueryClientProvider>,
  );
}

function editorMarkup(metadata: Metadata) {
  const component = templateEditorConfig.components.WidgetSidebar;
  const render = component.render as (
    props: Record<string, unknown>,
  ) => React.ReactNode;

  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      {render({
        id: "widget-sidebar",
        puck: { ...PUCK, metadata },
      })}
    </QueryClientProvider>,
  );
}

describe("WidgetSidebar block", () => {
  beforeEach(() => {
    sticky.options.length = 0;
  });

  it("is offered in the template palette only with only style and animation fields", () => {
    const templateComponent = templateEditorConfig.components.WidgetSidebar;
    expect(templateComponent).toBeDefined();
    expect(Object.keys(templateComponent.fields ?? {}).sort()).toEqual([
      "animation",
      "styles",
    ]);
    expect(templateEditorConfig.categories?.dynamic?.components).toContain(
      "WidgetSidebar",
    );

    expect(pageEditorConfig.components.WidgetSidebar).toBeUndefined();
    for (const category of Object.values(pageEditorConfig.categories ?? {})) {
      expect(category.components).not.toContain("WidgetSidebar");
    }
  });

  it("renders every enabled widget snapshot in order inside the legacy sticky wrapper by default", () => {
    const markup = publicMarkup(WIDGETS);

    expect(sticky.options).toContainEqual({ offsetTop: 100, offsetBottom: 20 });
    expect(markup.indexOf("Latest stories")).toBeLessThan(
      markup.indexOf("Topics"),
    );
    expect(markup.indexOf("Topics")).toBeLessThan(markup.indexOf("Shop"));
    expect(markup.indexOf("Shop")).toBeLessThan(markup.indexOf("Follow us"));
    expect(markup).toContain("First story");
    expect(markup).toContain("Craft");
    expect(markup).toContain("https://youtube.example/site");
  });

  it("renders nothing publicly when no widget is enabled", () => {
    expect(publicMarkup([])).toBe("");
  });

  it("keeps a selectable marker in the canvas when no widget is enabled", () => {
    const canvas = editorMarkup({
      collections: { [SIDEBAR_WIDGETS_COLLECTION]: { items: [] } },
    });

    expect(canvas).toContain("Widget sidebar — no widgets enabled.");
  });

  it("previews enabled widgets from the server snapshot in Puck metadata", () => {
    const canvas = editorMarkup({
      collections: { [SIDEBAR_WIDGETS_COLLECTION]: { items: WIDGETS } },
    });

    expect(canvas).toContain("First story");
    expect(canvas).toContain("Craft");
    expect(canvas).toContain("https://youtube.example/site");
    expect(canvas).not.toContain("no widgets enabled");
  });

  it("marks the sticky root for the canvas-only native sticky rule without diverging markup", () => {
    const canvas = editorMarkup({
      collections: { [SIDEBAR_WIDGETS_COLLECTION]: { items: WIDGETS } },
    });
    const page = publicMarkup(WIDGETS);

    for (const markup of [canvas, page]) {
      expect(markup).toContain("puck-sidebar-sticky");
      expect(markup).not.toContain("position:sticky");
    }
    expect(publicMarkup(WIDGETS, { sticky: false })).not.toContain(
      "puck-sidebar-sticky",
    );
  });

  it("applies native CSS sticky only in the canvas through puck-base.css", () => {
    const selector = "[data-puck-component].puck-sidebar-sticky";
    const rule = readPuckBaseRules().find(
      (candidate) =>
        !candidate.media &&
        candidate.selector
          .split(",")
          .map((part) => part.replace(/\s+/g, " ").trim())
          .includes(selector),
    );

    if (!rule) throw new Error(`puck-base.css has no rule for ${selector}`);

    const props = declarations(rule);
    expect(props.get("position")).toBe("sticky !important");
    expect(props.get("top")).toBe("0");
  });
});
