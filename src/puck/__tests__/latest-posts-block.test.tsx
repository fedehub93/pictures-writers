// @vitest-environment happy-dom
import type { Metadata, PuckContext } from "@puckeditor/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { LatestPost } from "@/modules/blog/posts/lib/latest-posts";

import { config as pageEditorConfig } from "../config";
import { LATEST_POSTS_COLLECTION } from "../blocks/LatestPosts/defaults";
import { renderLatestPostsBlock } from "../blocks/LatestPosts/render";
import type { LatestPostsContent } from "../blocks/LatestPosts/types";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: true,
  dragRef: null,
};

function post({
  title,
  slug,
  publishedAt,
  categories = [],
  author = "Ada Writer",
}: {
  title: string;
  slug: string;
  publishedAt: string;
  categories?: { id: string; title: string; slug: string }[];
  author?: string;
}): LatestPost {
  const [firstName, lastName] = author.split(" ");

  return {
    id: `version-${slug}`,
    rootId: `root-${slug}`,
    slug,
    title,
    description: `${title} description`,
    imageCoverUrl: "",
    imageCoverAlt: "",
    imageCoverBlurDataURL: null,
    authors: [{ firstName, lastName }],
    categories,
    publishedAt: new Date(publishedAt),
  };
}

const CRAFT = { id: "cat-craft", title: "Craft", slug: "craft" };
const BUSINESS = { id: "cat-business", title: "Business", slug: "business" };

/**
 * Newest first, the order the public query returns. The block only filters and
 * slices; ordering stays in one place, the query.
 */
const POSTS: LatestPost[] = [
  post({
    title: "Newer story",
    slug: "newer-story",
    publishedAt: "2025-03-01T00:00:00Z",
    categories: [BUSINESS],
    author: "Grace Editor",
  }),
  post({
    title: "Older story",
    slug: "older-story",
    publishedAt: "2025-01-01T00:00:00Z",
    categories: [CRAFT],
  }),
];

function publicMarkup(
  content: LatestPostsContent,
  items: LatestPost[] = POSTS,
  layout?: Record<string, unknown>,
) {
  return renderToStaticMarkup(
    <>
      {renderLatestPostsBlock({
        content,
        styles: layout ? { base: { layout } } : undefined,
        items,
        editing: false,
      })}
    </>,
  );
}

function editorMarkup(
  content: LatestPostsContent,
  metadata: Metadata = {},
) {
  const render = pageEditorConfig.components.LatestPosts.render as (
    props: Record<string, unknown>,
  ) => React.ReactNode;

  return renderToStaticMarkup(
    render({
      id: "latest-posts",
      content,
      puck: { ...PUCK, metadata },
    }),
  );
}

describe("LatestPosts block", () => {
  it("renders the requested limit with the newest post first", () => {
    const one = publicMarkup({ limit: 1 });
    const two = publicMarkup({ limit: 2 });

    expect(one).toContain("Newer story");
    expect(one).not.toContain("Older story");
    expect(two).toContain("Newer story");
    expect(two).toContain("Older story");
    expect(two.indexOf("Newer story")).toBeLessThan(two.indexOf("Older story"));
  });

  it("filters the collection by one category", () => {
    const craftOnly = publicMarkup({ limit: 12, categorySlug: "craft" });

    expect(craftOnly).toContain("Older story");
    expect(craftOnly).not.toContain("Newer story");
  });

  it("hides each card part independently", () => {
    const full = publicMarkup({ limit: 12 });
    const withoutImage = publicMarkup({ limit: 12, showImage: false });
    const withoutDate = publicMarkup({ limit: 12, showDate: false });
    const withoutAuthors = publicMarkup({ limit: 12, showAuthors: false });
    const withoutCategories = publicMarkup({
      limit: 12,
      showCategories: false,
    });

    expect(full).toContain("Pubblicato");
    expect(full).toContain("Ada Writer");
    expect(full).toContain("Craft");

    expect(withoutImage).not.toContain("<img");
    expect(withoutDate).not.toContain("Pubblicato");
    expect(withoutAuthors).not.toContain("Ada Writer");
    expect(withoutCategories).not.toContain("Craft");
  });

  it("lists the archive category instead of the authored filter", () => {
    const markup = renderToStaticMarkup(
      <>
        {renderLatestPostsBlock({
          content: { limit: 12, categorySlug: "business" },
          items: POSTS,
          categorySlugOverride: "craft",
          editing: false,
        })}
      </>,
    );

    expect(markup).toContain("Older story");
    expect(markup).not.toContain("Newer story");
  });

  it("previews the archive category from template metadata in the canvas", () => {
    const canvas = editorMarkup(
      { limit: 12, categorySlug: "business" },
      {
        ...metadata(POSTS),
        template: {
          category: { kind: "post", slug: "craft", title: "Craft" },
        },
      },
    );

    expect(canvas).toContain("Older story");
    expect(canvas).not.toContain("Newer story");
  });

  it("stays empty on a product archive in the canvas", () => {
    const canvas = editorMarkup(
      { limit: 12 },
      {
        ...metadata(POSTS),
        template: {
          category: { kind: "product", slug: "craft", title: "Craft" },
        },
      },
    );

    expect(canvas).toContain("No published posts yet.");
    expect(canvas).not.toContain("Newer story");
    expect(canvas).not.toContain("Older story");
  });

  it("renders nothing publicly when the collection is empty", () => {
    expect(publicMarkup({ limit: 3 }, [])).toBe("");
  });

  it("keeps an empty collection selectable in the canvas", () => {
    const canvas = editorMarkup({ limit: 3 }, metadata());

    expect(canvas).toContain("No published posts yet.");
  });

  it("previews the server snapshot from Puck metadata", () => {
    const canvas = editorMarkup({ limit: 1 }, metadata(POSTS));

    expect(canvas).toContain("Newer story");
    expect(canvas).not.toContain("Older story");
  });

  it("applies the same markup in the canvas and on the page", () => {
    const canvas = editorMarkup({ limit: 2 }, metadata(POSTS));
    const page = publicMarkup({ limit: 2 });

    expect(page).toBe(canvas);
  });

  it("applies the CSS ID and the base responsive grid to the block root", () => {
    const markup = publicMarkup({ limit: 12 }, POSTS, {
      cssId: "#Latest-Stories",
    });

    expect(markup).toContain('id="latest-stories"');
    expect(markup).toContain("--disp-d:grid");
    expect(markup).toContain("puck-block-root");
  });
});

function metadata(items: LatestPost[] = []): Metadata {
  return {
    collections: {
      [LATEST_POSTS_COLLECTION]: {
        items,
        options: { categories: [CRAFT, BUSINESS] },
      },
    },
  };
}
