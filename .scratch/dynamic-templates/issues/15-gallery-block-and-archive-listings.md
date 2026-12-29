# 15: Gallery block and archive listings

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the whole-list renderings no token can express. The product gallery as a dedicated server block in the Post body / `LatestPostsServer` pattern — freely positionable in a product template, rendering the gallery in editorial order with the block's own empty state when there is none. The archive templates' listings through the **existing collection blocks** (the `LatestPosts`/`Reviews` family and their index/render/server + metadata-preview pattern), driven by the page's category context so a post category archive lists that category's posts and a product category archive lists that category's products — wired within that established pattern, no new block grammar.

**Blocked by:** 12 (Hydrate pass, dispatcher and Post body block), 13 (Source inventory and canvas sample entity).

**Status:** done

- [x] A product template renders the full gallery in editorial order via the gallery block, with a graceful empty state
- [x] An archive template lists the category's entities through the collection blocks, driven by the page's category context
- [x] The canvas previews the gallery and the listing against the sample entity
- [x] Lint, typecheck and the test suite are green

## Comments

**2026-12-29 — landed in `752b4e0a`** (`feat(templates): render the product gallery and archive listings`, branch `master`).

What landed, per the ticket's scope and the decisions agreed before implementation:

- **Product gallery block** (`src/puck/blocks/ProductGallery/`): a server block in the Post body / LatestPostsServer pattern (`index/render/server/types`, styles + animation, `inline: true`), reading the viewed product's gallery from the template render's Puck metadata in editorial `sort` order. It reuses the existing `ProductGallery` carousel, renders nothing publicly when the product has no gallery, and keeps a dashed selectable marker in the canvas. `renderTemplatePage` receives the product's gallery from the product detail route, and the builder sample snapshot carries it for the canvas.
- **Products collection block** (`src/puck/blocks/Products/`): the archive listing counterpart that did not exist, built in the LatestPosts/Reviews family (field, render, server, index, types, defaults, preview metadata). Its live query `getLatestPublishedProducts` returns non-affiliate published products with a category, newest first, optional category filter, limit clamping; product category options come from `getProductCategoryOptions`. Card rendering is shared with the category listing through `ProductCard` (the unused purchase query was dropped from `WebinarCard` so the card works in the canvas without a database).
- **Archive category context**: the post and product category archive routes pass `{ kind, slug, title }` in template metadata; `LatestPosts` and `Products` use it as an override of their authored category filter. Cross-kind collection blocks render empty on the archive (no public output, canvas empty marker) and their category field is replaced by the category-context alert in the panel. The template builder passes the sample category's filtered collections snapshot (and an empty snapshot for the other kind) so the canvas previews the listing against the sample entity.
- **Palette and canvas**: `Products` is on the page palette; `Products`, `LatestPosts`, `Reviews` and `ProductGallery` are in the shared template palette as entity-driven blocks. Both builder pages supply the collection previews and category options; the template builder also supplies sample gallery and category context.
- **Tests**: query suite for `getLatestPublishedProducts`; block suites for `Products` and `ProductGallery` (ordering, limits, archive override, cross-kind empty state, canvas snapshot/preview parity, empty markers, style root); field suite for the category-context panel replacement; template sample/builder tests for gallery/category metadata and filtered collections; route-level tests for gallery order, graceful empty gallery, post/product archive listings through the collection blocks and cross-kind emptiness.

**Code review (two-axis, standards + spec).** Standards findings closed: path-alias imports in the new shop modules, category option type moved to `lib/`, named `TemplateCanvasMetadata`, removed dead `WebinarCard` props, updated `docs/puck-canvas.md` for Products nested-link anchors and the metadata/gallery/archive contracts. Spec findings closed: added the field-behaviour test for the hidden category select and made cross-kind collection blocks render empty with the context note instead of falling back to an unfiltered listing. Judgement calls: the gallery block sorts by `sort` in its pure render as its own guarantee even though the sample reader also orders; the canvas keeps the shared collection-block palette and relies on the archive context to empty blocks that the page does not feed.

**Verification output.** Full suite `npm run test:run` → 395 files, 3784 tests, 0 failures; `npm run lint` (quiet) exit 0; `npm run typecheck` exit 0; `npm run check:doc-citations` → 113 docs, 0 broken citations; `npm run build:agent` → compiled successfully with migrations up to date. The pre-existing untracked `.scratch/security/` directory was left untouched.
