// @vitest-environment happy-dom
import type { PuckContext, SlotComponent } from "@puckeditor/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

/**
 * The Icon block's glyph loads lazily; a plain svg keeps the static markup
 * focused on the block's own single root.
 */
vi.mock("@/puck/blocks/Icon/ui/icon-glyph", () => ({
  IconGlyph: ({
    name: _name,
    ...props
  }: { name?: string } & React.SVGProps<SVGSVGElement>) => <svg {...props} />,
}));

vi.mock("@/modules/forms/builder/runner/form-runner", () => ({
  FormRunner: () => null,
}));

import type { LatestPost } from "@/modules/blog/posts/lib/latest-posts";
import type { PublishedReview } from "@/modules/reviews/lib/published-reviews";
import type { LatestProduct } from "@/modules/shop/products/lib/latest-products";

import { BLOCK_DEFAULT_PROPS } from "../blocks/defaults";
import { LATEST_POSTS_COLLECTION } from "../blocks/LatestPosts/defaults";
import { renderLatestPostsBlock } from "../blocks/LatestPosts/render";
import { PRODUCTS_COLLECTION } from "../blocks/Products/defaults";
import { renderProductsBlock } from "../blocks/Products/render";
import { REVIEWS_COLLECTION } from "../blocks/Reviews/defaults";
import { renderReviewsBlock } from "../blocks/Reviews/render";
import { SIDEBAR_WIDGETS_COLLECTION } from "../blocks/WidgetSidebar/defaults";
import { renderWidgetSidebarBlock } from "../blocks/WidgetSidebar/render";
import type { SidebarWidgetSnapshot } from "../blocks/WidgetSidebar/types";
import { renderBrandBlock } from "../blocks/Brand/render";
import { renderCopyrightBlock } from "../blocks/Copyright/render";
import { renderNavbarBlock } from "../blocks/NavbarBlock/render";
import { editorComponentConfigs } from "../config";
import { mergePropsWithDefaults } from "../lib/merge-props";
import { pageRenderConfig } from "../render-config";
import { renderConfigForRegion } from "../region/render-config";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: false,
  dragRef: null,
};

type StubSlotProps = {
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  ref?: React.Ref<HTMLDivElement>;
};

const SlotStub: SlotComponent = (props?: StubSlotProps) => {
  const stubProps: StubSlotProps = props ?? {};
  const { id, ref, className, style } = stubProps;

  return (
    <div
      id={id}
      ref={ref}
      data-slot="stub"
      className={className}
      style={style}
    />
  );
};

const POST: LatestPost = {
  id: "post-1",
  rootId: "post-root-1",
  slug: "probe-post",
  title: "Probe post",
  description: "Probe description",
  imageCoverUrl: "",
  imageCoverAlt: "",
  imageCoverBlurDataURL: null,
  authors: [{ firstName: "Ada", lastName: "Writer" }],
  categories: [],
  publishedAt: new Date("2025-01-01T00:00:00Z"),
};

const REVIEW: PublishedReview = {
  id: "review-1",
  reviewerName: "Ada Writer",
  role: "Sceneggiatrice",
  rating: 4.5,
  comment: "Probe review",
  date: new Date("2099-01-01T00:00:00Z"),
  verifiedPurchase: false,
};

const PRODUCT: LatestProduct = {
  id: "product-1",
  rootId: "product-root-1",
  slug: "probe-product",
  title: "Probe product",
  category: { title: "Craft", slug: "craft" },
  imageCover: null,
  price: 49,
  discountedPrice: null,
  metadata: null,
};

const CSS_ID_STYLES = {
  base: { layout: { cssId: "anim-root" } },
};

const SIDEBAR_WIDGETS: SidebarWidgetSnapshot[] = [
  {
    id: "sidebar-post",
    kind: "post",
    label: "Sidebar posts",
    posts: [
      {
        rootId: "post-root-1",
        slug: "probe-post",
        title: "Probe post",
        imageCover: null,
      },
    ],
  },
];

type BlockCase = {
  name: string;
  props: Record<string, unknown>;
  region?: "HEADER" | "FOOTER";
  metadata?: Record<string, unknown>;
};

const CASES: BlockCase[] = [
  {
    name: "Container",
    props: { items: SlotStub, styles: CSS_ID_STYLES },
  },
  {
    name: "Separator",
    props: { styles: CSS_ID_STYLES },
  },
  {
    name: "Icon",
    props: { icon: { name: "star" }, styles: CSS_ID_STYLES },
  },
  {
    name: "Image",
    props: {
      image: { src: "/cover.png", alt: "Cover", href: "/blog/" },
      styles: CSS_ID_STYLES,
    },
  },
  {
    name: "Form",
    props: {
      form: {
        id: "form-1",
        gtmEventName: null,
        content: { id: "root" },
      },
      styles: CSS_ID_STYLES,
    },
  },
  {
    name: "Heading",
    props: { text: "Hello", level: "h2", styles: CSS_ID_STYLES },
  },
  {
    name: "Text",
    props: { text: "Hello", styles: CSS_ID_STYLES },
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
      styles: CSS_ID_STYLES,
    },
  },
  {
    name: "ActionButton",
    props: {
      action: "product.checkout",
      button: { variant: "primary", label: "Acquire" },
      styles: CSS_ID_STYLES,
    },
    metadata: {
      template: {
        product: {
          id: "product-root-1",
          rootId: "product-root-1",
          slug: "webinar",
          url: "/shop/courses/webinar/",
          type: "WEBINAR",
          acquisitionMode: "PAID",
          form: null,
          title: "Webinar",
          cover: null,
          checkoutAvailable: true,
          siteName: "Acme",
        },
      },
    },
  },
  {
    name: "AuthorBox",
    props: { styles: CSS_ID_STYLES },
    metadata: {
      template: {
        post: {
          tags: [],
          categories: [],
          authors: [
            {
              firstName: "Ada",
              lastName: "Lovelace",
              bio: null,
              imageUrl: null,
            },
          ],
        },
      },
    },
  },
  {
    name: "Newsletter",
    props: { content: "Copy", styles: CSS_ID_STYLES },
  },
  {
    name: "PostTerms",
    props: { styles: CSS_ID_STYLES },
    metadata: {
      template: {
        post: {
          tags: [{ title: "Noir", slug: "noir" }],
          categories: [],
        },
      },
    },
  },
  {
    name: "LatestPosts",
    props: { content: { limit: 1 }, styles: CSS_ID_STYLES },
    metadata: {
      collections: {
        [LATEST_POSTS_COLLECTION]: {
          items: [POST],
          options: { categories: [] },
        },
      },
    },
  },
  {
    name: "Products",
    props: { content: { limit: 1 }, styles: CSS_ID_STYLES },
    metadata: {
      collections: {
        [PRODUCTS_COLLECTION]: {
          items: [PRODUCT],
          options: { categories: [] },
        },
      },
    },
  },
  {
    name: "Reviews",
    props: { content: { limit: 1 }, styles: CSS_ID_STYLES },
    metadata: {
      collections: {
        [REVIEWS_COLLECTION]: { items: [REVIEW] },
      },
    },
  },
  {
    name: "PostBody",
    props: { styles: CSS_ID_STYLES },
    metadata: {
      template: {
        body: {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Body" }] },
          ],
        },
      },
    },
  },
  {
    name: "ProductGallery",
    props: { styles: CSS_ID_STYLES },
    metadata: {
      template: {
        gallery: [
          {
            sort: 1,
            media: {
              id: "media-1",
              url: "/media/gallery.jpg",
              altText: "Gallery image",
            },
          },
        ],
      },
    },
  },
  {
    name: "WidgetSidebar",
    props: { styles: CSS_ID_STYLES },
    metadata: {
      collections: {
        [SIDEBAR_WIDGETS_COLLECTION]: { items: SIDEBAR_WIDGETS },
      },
    },
  },
  {
    name: "Brand",
    region: "HEADER",
    props: {
      content: { showLogo: false, showSiteName: true },
      styles: CSS_ID_STYLES,
    },
    metadata: { siteName: "Acme", logoUrl: "/logo.png" },
  },
  {
    name: "LinkList",
    region: "FOOTER",
    props: {
      content: {
        title: "Resources",
        links: [{ link: { type: "external", url: "/blog/", label: "Blog" } }],
      },
      styles: CSS_ID_STYLES,
    },
  },
  {
    name: "Copyright",
    region: "FOOTER",
    props: { content: { showYear: false }, styles: CSS_ID_STYLES },
    metadata: { siteName: "Acme" },
  },
  {
    name: "TopBar",
    region: "HEADER",
    props: {
      content: SlotStub,
      settings: { dismissible: false },
      styles: CSS_ID_STYLES,
    },
  },
  {
    name: "SearchBar",
    region: "HEADER",
    props: {
      content: { placeholder: "Search", variant: "inline" },
      styles: CSS_ID_STYLES,
    },
  },
  {
    name: "NavbarBlock",
    region: "HEADER",
    props: {
      content: {
        layout: "compact",
        items: [
          {
            type: "link",
            label: "Blog",
            link: { label: "Blog", href: "/blog/" },
          },
        ],
      },
      styles: CSS_ID_STYLES,
    },
  },
];

type RenderFn = (props: Record<string, unknown>) => React.ReactNode;

function renderThrough(node: React.ReactNode) {
  return renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      {node}
    </QueryClientProvider>,
  );
}

function renderEditor(testCase: BlockCase, props: Record<string, unknown>) {
  const render = editorComponentConfigs[testCase.name]?.render as
    | RenderFn
    | undefined;

  if (!render) throw new Error(`${testCase.name} has no editor render`);

  const defaults = BLOCK_DEFAULT_PROPS[testCase.name] ?? {};

  return renderThrough(
    render(
      mergePropsWithDefaults(defaults, {
        id: `anim-${testCase.name}`,
        ...props,
        puck: {
          ...PUCK,
          isEditing: true,
          dragRef: () => undefined,
          metadata: testCase.metadata ?? {},
        },
      }),
    ),
  );
}

function renderPublic(testCase: BlockCase, props: Record<string, unknown>) {
  const defaults = BLOCK_DEFAULT_PROPS[testCase.name] ?? {};
  const resolved = mergePropsWithDefaults(defaults, props);

  switch (testCase.name) {
    case "Brand":
      return renderThrough(
        renderBrandBlock({
          ...resolved,
          siteName: "Acme",
          logoUrl: "/logo.png",
        }),
      );
    case "Copyright":
      return renderThrough(
        renderCopyrightBlock({ ...resolved, siteName: "Acme" }),
      );
    case "NavbarBlock":
      return renderThrough(renderNavbarBlock(resolved));
    case "LatestPosts":
      return renderThrough(
        renderLatestPostsBlock({
          ...resolved,
          items: [POST],
          editing: false,
        }),
      );
    case "Products":
      return renderThrough(
        renderProductsBlock({
          ...resolved,
          items: [PRODUCT],
          editing: false,
        }),
      );
    case "Reviews":
      return renderThrough(
        renderReviewsBlock({
          ...resolved,
          items: [REVIEW],
          editing: false,
        }),
      );
    case "WidgetSidebar":
      return renderThrough(
        renderWidgetSidebarBlock({
          ...resolved,
          widgets: SIDEBAR_WIDGETS,
          editing: false,
        }),
      );
    default: {
      const components = testCase.region
        ? renderConfigForRegion(testCase.region).components
        : pageRenderConfig.components;
      const render = (
        components as unknown as Record<string, { render?: RenderFn }>
      )[testCase.name]?.render;

      if (!render) throw new Error(`${testCase.name} has no public render`);

      return renderThrough(
        render({
          ...props,
          id: `anim-${testCase.name}`,
          puck: {
            ...PUCK,
            metadata: testCase.metadata ?? {},
            isEditing: false,
            dragRef: null,
          },
        }),
      );
    }
  }
}

function rootOf(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html;

  expect(host.children, "the block must render a single root with no wrapper").toHaveLength(
    1,
  );

  return host.firstElementChild as HTMLElement;
}

function expectRoot(html: string, classes: string[]) {
  const root = rootOf(html);

  expect(root.id).toBe("anim-root");
  expect(root.hasAttribute("data-puck-component")).toBe(false);

  for (const className of classes) {
    expect(
      root.classList.contains(className),
      `root should carry ${className}`,
    ).toBe(true);
  }

  return root;
}

/**
 * TopBar intentionally carries `puck-top-bar-public` only on the published
 * page (the canvas keeps a dismissed bar editable); every other block's markup
 * is byte-identical across the two paths.
 */
function expectCanvasMatchesPage(
  testCase: BlockCase,
  editorHtml: string,
  publicHtml: string,
) {
  if (testCase.name === "TopBar") return;

  expect(publicHtml).toBe(editorHtml);
}

describe("animation classes on every registered block", () => {
  it("covers every registered block", () => {
    expect(CASES.map((entry) => entry.name).sort()).toEqual(
      Object.keys(editorComponentConfigs).sort(),
    );
  });

  it.each(CASES)(
    "$name puts the preset class on its single root in canvas and page",
    (testCase) => {
      const props = {
        ...testCase.props,
        animation: { preset: "bounce", trigger: "hover" },
      };
      const editorHtml = renderEditor(testCase, props);
      const publicHtml = renderPublic(testCase, props);

      expectCanvasMatchesPage(testCase, editorHtml, publicHtml);

      for (const html of [editorHtml, publicHtml]) {
        const root = expectRoot(html, [
          "puck-block-root",
          "puck-anim-bounce",
          "puck-anim-hover",
        ]);

        expect(root.querySelector(".puck-anim-bounce")).toBeNull();
      }
    },
  );

  it.each(CASES)(
    "$name emits no animation class when animation is absent or malformed",
    (testCase) => {
      const absentEditor = renderEditor(testCase, testCase.props);
      const absentPublic = renderPublic(testCase, testCase.props);

      expectCanvasMatchesPage(testCase, absentEditor, absentPublic);

      expect(absentEditor).not.toContain("puck-anim-");
      expect(absentPublic).not.toContain("puck-anim-");
      expectRoot(absentEditor, ["puck-block-root"]);
      expectRoot(absentPublic, ["puck-block-root"]);

      for (const animation of [
        { preset: "spin-forever" },
        { preset: "bounce", trigger: "click" },
        "bounce",
      ]) {
        const editorHtml = renderEditor(testCase, {
          ...testCase.props,
          animation,
        });
        const publicHtml = renderPublic(testCase, {
          ...testCase.props,
          animation,
        });

        expectCanvasMatchesPage(testCase, editorHtml, publicHtml);

        expect(editorHtml).not.toContain("puck-anim-");
        expect(publicHtml).not.toContain("puck-anim-");
        expectRoot(editorHtml, ["puck-block-root"]);
        expectRoot(publicHtml, ["puck-block-root"]);
      }
    },
  );

  it("keeps the animation class on the Image div, the Form placeholder and the Button text fallback", () => {
    const animation = { preset: "pulse" };
    const image = CASES.find((entry) => entry.name === "Image")!;
    const form = CASES.find((entry) => entry.name === "Form")!;
    const button = CASES.find((entry) => entry.name === "Button")!;

    const imageProps = {
      image: { src: "/cover.png", alt: "Cover" },
      styles: CSS_ID_STYLES,
      animation,
    };
    const imageEditor = renderEditor(image, imageProps);
    const imagePublic = renderPublic(image, imageProps);

    expect(imagePublic).toBe(imageEditor);
    expect(rootOf(imageEditor).tagName).toBe("DIV");
    expectRoot(imageEditor, ["puck-block-root", "puck-anim-pulse"]);

    const formProps = {
      form: { id: "", content: null, gtmEventName: null },
      styles: CSS_ID_STYLES,
      animation,
    };
    const formEditor = renderEditor(form, formProps);
    const formPublic = renderPublic(form, formProps);

    expect(formPublic).toBe(formEditor);
    expect(rootOf(formEditor).tagName).toBe("DIV");
    expect(rootOf(formEditor).textContent).toBe("Select a valid form!");
    expectRoot(formEditor, ["puck-block-root", "puck-anim-pulse"]);

    const buttonProps = {
      button: { link: { label: "Removed page" } },
      styles: CSS_ID_STYLES,
      animation,
    };
    const buttonEditor = renderEditor(button, buttonProps);
    const buttonPublic = renderPublic(button, buttonProps);

    expect(buttonPublic).toBe(buttonEditor);
    expect(rootOf(buttonEditor).tagName).toBe("SPAN");
    expectRoot(buttonEditor, ["puck-block-root", "puck-anim-pulse"]);
  });
});
