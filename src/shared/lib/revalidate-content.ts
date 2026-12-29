import "server-only";

import { revalidatePath } from "next/cache";

/**
 * Scope of content revalidation.
 *
 * Each scope revalidates the surfaces that depend on the changed content,
 * so edits propagate instantly without a full application rebuild.
 *
 * See ADR-0001 (docs/adr/0001-on-demand-revalidation.md) for the rationale
 * behind route-level invalidation and the ISR backstop strategy.
 */
export type RevalidateScope =
  | "post"
  | "page"
  | "home"
  | "product"
  | "review"
  | "category"
  | "tag"
  | "author"
  | "settings"
  | "widgets"
  | "template"
  | "all";

/**
 * Revalidate the public surfaces affected by a content change.
 *
 * @param scope - The kind of content that changed. Determines which surfaces
 *   are revalidated.
 * @param slug - The URL path of the specific content item (e.g. `"blog/mio-post"`,
 *   `"shop/ebooks/mio-ebook"`). When provided, the item's own page is revalidated
 *   in addition to the aggregate surfaces for the scope.
 *
 * Surfaces revalidated per scope:
 * - **post**: the post page + `/blog` segment (listing, pagination, categories,
 *   tags) + home + every public Page route, because `LatestPosts` can sit on
 *   any Page, not only `/`
 * - **page**: the Puck page
 * - **home**: the layout scope of `/`. The Home is a Page served at the front
 *   page, so publishing or assigning it must replace the prerendered `/` with
 *   the Installation's own content.
 * - **product**: the `/shop` segment (listing, categories, and every product page
 *   at `/shop/{categorySlug}/{productSlug}`). No slug is needed for
 *   products: revalidating the `/shop` layout covers all product pages, and a
 *   bare `product.slug` would not match the two-segment URL.
 * - **review**: home (`/`), the `/shop` segment (product pages) and every public
 *   Page route, because `Reviews` can sit on any Page, not only `/`.
 * - **category**: a blog or product category edit revalidates the category
 *   archive route pattern, the `/blog` and `/shop` listing surfaces, the home
 *   and every public Page route — templates on any route can render a category
 *   title/url and collection blocks show categories. The optional slug is the
 *   category's own path when it has one.
 * - **tag**: a tag edit revalidates the blog archive route pattern (tags share
 *   the `/blog/[slug]` route with categories), the `/blog` listing, the home
 *   and every public Page route (post detail templates render tag titles).
 * - **author**: a user profile edit can change the author names shown on post
 *   detail templates, listings, the home and every public Page route.
 * - **settings**: root layout (navbar/footer) — settings affect the whole site
 * - **widgets**: root layout only — widgets render on every post page (sidebar, bottom,
 *   popup) and potentially the home/hero, so a change invalidates the whole site.
 * - **template**: one route pattern of a Page template's page type. A template
 *   has no URL of its own, so the `slug` argument is a route pattern from the
 *   page-type registry (src/modules/templates/registry.ts), revalidated as a
 *   page file — which replaces every dynamic page the template can serve.
 *   Publishing, unpublishing, reassigning or deleting a template revalidates
 *   each of its type's patterns (ADR-0059).
 * - **all**: root layout — emergency "revalidate everything" (replaces the old webhook build)
 *
 * `sitemap.xml` and the two `llms` files are not revalidated: they are generated
 * on every request from settings and published content (ADR-0036).
 */
export function revalidateContent(
  scope: RevalidateScope,
  slug?: string,
): void {
  // A template never renders a standalone page: the slug argument is a route
  // pattern from the page-type registry, and it is revalidated as a page file
  // so every dynamic page of that type re-renders. Handled before the generic
  // slug path below, which would treat the pattern as a concrete URL.
  if (scope === "template") {
    if (slug) {
      revalidatePath(leadingSlash(slug), "page");
    }
    return;
  }

  // Revalidate the specific content page if a slug is provided
  if (slug) {
    revalidatePath(leadingSlash(slug));
  }

  switch (scope) {
    case "post":
      // Blog listing, pagination, categories, and tags
      revalidatePath("/blog");
      revalidatePath("/(home)/(routes)/blog/[slug]", "page");
      // The front page can contain LatestPosts independently of the Home Page,
      // and so can every page served by the public catch-all route. A route
      // pattern invalidates the whole matching page file, which is what keeps
      // a collection block on a non-home Page from going stale.
      revalidatePath("/");
      revalidatePath("/(home)/(routes)/[...slug]", "page");
      break;

    case "page":
      // The page's own path is revalidated above by `slug`; pages don't
      // affect any listing.
      break;

    case "home":
      // The Home is served at `/` through the same layout as the rest of the
      // site; the layout scope replaces the whole front page.
      revalidatePath("/", "layout");
      break;

    case "product":
      // Shop listing and categories
      revalidatePath("/shop", "layout");
      break;

    case "review":
      // Home testimonials and every product page under the shop segment
      revalidatePath("/", "layout");
      revalidatePath("/shop", "layout");
      // `Reviews` is available on every Page, so the public catch-all route is
      // invalidated too; otherwise a non-home Page carrying the block goes
      // stale until the ISR backstop.
      revalidatePath("/(home)/(routes)/[...slug]", "page");
      break;

    case "category":
      // Category pages share the blog archive route; product category pages
      // live under the shop segment, and both vocabularies can appear in
      // templated detail pages. Category titles also appear on listing cards,
      // LatestPosts blocks and the home page.
      revalidatePath("/blog");
      revalidatePath("/(home)/(routes)/blog/[slug]", "page");
      revalidatePath("/shop", "layout");
      revalidatePath("/(home)/(routes)/shop/[categorySlug]", "page");
      revalidatePath(
        "/(home)/(routes)/shop/[categorySlug]/[productSlug]",
        "page",
      );
      revalidatePath("/");
      revalidatePath("/(home)/(routes)/[...slug]", "page");
      break;

    case "tag":
    case "author":
      // Tags render on the same `/blog/[slug]` route file as categories; a
      // user's name can appear on post cards and listings; both can appear in
      // Post detail templates anywhere a Page renders posts.
      revalidatePath("/blog");
      revalidatePath("/(home)/(routes)/blog/[slug]", "page");
      revalidatePath("/");
      revalidatePath("/(home)/(routes)/[...slug]", "page");
      break;

    case "widgets":
      // Widgets render on every post page (sidebar, bottom, popup) and potentially
      // on the home/hero, so a change invalidates the whole site via the root layout.
      revalidatePath("/", "layout");
      break;

    case "settings":
    case "all":
      // Settings affect navbar/footer globally; "all" is the emergency fallback
      // that replaces the old triggerWebhookBuild() full rebuild
      revalidatePath("/", "layout");
      break;
  }
}

/** Normalize a path or route pattern to its leading-slash form. */
function leadingSlash(value: string): string {
  return value.startsWith("/") ? value : `/${value}`;
}
