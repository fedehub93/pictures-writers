# 16: Legacy parity on templated pages

Parent: the [spec](../spec.md) (source: the legacy-parity review after tickets 09–15, 2026-12-29).

**What to build:** an assigned Page template replaces the legacy hard-coded UI without losing the non-UI behaviour the hard-coded views emit, and the hard-coded views themselves stay untouched as the fallback. On templated post detail, product detail, post category archive and product category archive the route emits the same structured data (JSON-LD) as the hard-coded fallback — `BlogPosting` + `FAQPage` on a post; `Product`, or `Course` + `Event` for a webinar with valid lessons, + `BreadcrumbList` + `FAQPage` on a product; `BreadcrumbList` on a product category archive; `ItemList` on a post category archive, derived from the category's published posts independently of the template's collection blocks — automatic and entity-derived at route level, with no editor control and no change to the template document. The layout's `Organization` and `WebSite` stay as they are; the pre-existing missing `BreadcrumbList` on `BlogPosting` is not added. A templated post detail normalizes the post's TipTap body with the legacy ad-block selection (active campaign/block, exclusions by post/category/tag) and placement/word-count normalization before rendering it, and the template canvas previews the same normalized body against the sample post; product bodies stay raw. Templated category archives keep the legacy empty-state redirects: post category with no published posts → `/blog`, product category with no published products → `/shop/ebooks`. The template branch composes the existing JSON-LD leaf components itself; no legacy view file is modified.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Templated post detail, product detail and both category archives emit the same `application/ld+json` payloads as the hard-coded fallback for the same entity and settings (same types and fields, no duplicates), and template content or tokens cannot alter, suppress or duplicate them
- [ ] Templated post detail renders the body with active ad blocks inserted with the legacy selection, placement and word count; the canvas preview matches the same normalization for the sample post; product body rendering is unchanged
- [ ] A templated post category archive with zero published posts redirects to `/blog` and a templated product category archive with zero published products redirects to `/shop/ebooks`, matching the legacy target
- [ ] The hard-coded views are left untouched, `generateMetadata` output remains identical with and without a template, and the layout structured data is unchanged
- [ ] Tests cover JSON-LD payload parity for all four page types, ad-block normalization parity public and canvas, and archive redirect parity; lint, typecheck and the full suite are green, and the production build against the agent database passes
- [ ] The SEO schema document records that templated pages keep the same structured data as the fallback
