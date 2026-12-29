# 13: Source inventory and canvas sample entity

Parent: the [spec](../spec.md) (source: the "Assemble the final spec" wayfinder ticket, resolved).

**What to build:** the dynamic sources editors actually pick from, and the preview they pick them against. The registry gains the source entries per the spec's inventory tables — post detail (title, description, localized date, author names in editorial order, category titles, tag titles, cover image, url), product detail (title, formatted price, formatted discounted price, free label, category title, per-type `metadata.*` sources, cover, first gallery image, url, category url), archives (title, description, url), settings on every page (site name, contact email, organisation fields, logo image, site url, one url source per configured social channel) — each declaring its formatter **and** escaper, image/link sources resolving to validated URLs through the Smart-link semantics. The builder canvas previews against the **sample entity** per [ADR-0059](../../../../docs/adr/0059-dynamic-values-resolve-in-a-hydrate-pass-with-registry-scoped-invalidation.md): the builder page reads it server-side once at open, builds the same sources map the public pass would, passes it through Puck metadata, and the canvas resolves with the same pure resolver — canvas and page cannot disagree. Default sample = the most recently published entity of the page type (the sample category for an archive); the user's pick is builder UI state carried in the URL, never persisted. Category, tag and author edits gain revalidation they never had (new scopes, same route patterns plus the listing surfaces).

**Blocked by:** 12 (Hydrate pass, dispatcher and Post body block).

**Status:** ready-for-agent

- [ ] Every source in the spec's tables resolves both on a rendered page and in the canvas, with the registry's formatting (localized date, formatted price)
- [ ] Image and link sources resolve to validated URLs; a source resolving to nothing renders empty text, a missing whole-value falls to the consuming block's empty state
- [ ] The sample pick is carried in the URL and never persisted; the default sample is the most recently published entity of the page type
- [ ] Category, tag and author edits revalidate the route patterns and listing surfaces (tests)
- [ ] Lint, typecheck and the test suite are green
