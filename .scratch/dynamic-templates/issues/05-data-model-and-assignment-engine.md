# Data model and assignment engine

Type: grilling
Status: resolved
Blocked by: 01

## Question

Where do templates live, and how are they **assigned** to dynamic pages?

1. **Storage**: a new `TemplateRoot`/`TemplateVersion` following the Root+Version pattern (draft/live for free, consistent with the rest) vs a `PageRoot` extension (discriminator/kind) vs a convention on `PageRoot`. Trade-offs: slug/URL (templates have no URL of their own), `homePageId`, versioning, permissions, separate admin lists.
2. **Rule-based assignment engine** (decided at charting: designed now, minimal v1 UI = default + per-category): the shape of the rules table (page type; default | categories | single entity | exclusions), resolution by specificity, what happens with circular or orphaned rules.
3. **Page type registration in code**: a registry mapping page type → entity model, context (detail vs archive), available dynamic sources. Charting requirement: adding "Event" tomorrow must be mechanical.
4. **The existing dispatcher**: the catch-all `src/app/(home)/(routes)/[...slug]/page.tsx` (page-then-post) and the `/shop/[category]/[product]` routes: where the request is intercepted and template vs hard-coded view is chosen (fallback confirmed).
5. **Domain terms**: Template, Page type, Assignment rule, Source, Dynamic value → propose/update `GLOSSARY.md`.

Consult the competitor findings (branch `research/competitors`) for the shape of the hierarchies/conditions. Call `grilling` + `domain-modeling`. ADR almost certain: Prisma schema + migration.

## Answer

Resolved 2026-12-28, live with the user (grilling). The hard-to-reverse decisions are recorded in [ADR-0057](../../../../docs/adr/0057-page-templates-as-root-plus-version-with-scoped-assignment.md) and in `GLOSSARY.md` "Page templates".

1. **Storage** — a dedicated `TemplateRoot`/`TemplateVersion` pair, on the ADR-0037 Site-region precedent: versioned, no slug, no URL. Unlike a Site region there can be many templates per page type, so the root is not keyed by the enum: it carries a `pageType` enum plus a non-unique display name, and its identity is the id. `TemplateVersion` stays lean — `puckData`, status, version, author — with no `seoId` and no cover: a template renders the entity's SEO and cover, never its own. Extending `PageRoot` (discriminator or reserved-slug convention) is rejected: `PageRoot`'s slug is its URL, and every public page query (catch-all, sitemap, `generateStaticParams`, build-time listing) would have to exclude template rows forever.
2. **Assignment** — a normalized `TemplateAssignment` table: one row per rule, with the page type, the template, a scope of `TYPE_DEFAULT` | `CATEGORY` | `ENTITY`, and exactly one of four nullable target FKs (`postCategoryId`, `productCategoryId`, `postRootId`, `productRootId` — posts and products have separate category and root tables; page type + scope pick the meaningful column). Partial unique indexes in hand-written migration SQL (Prisma cannot express them): one default per page type, one rule per (type, category), one per (type, entity). No `sort` column.
3. **Resolution** — most-specific-first chain: entity → category → type default → hard-coded view; at most three indexed lookups per request. A template with no live version is treated as absent (fall-through, never an error page). Orphan rules are structurally impossible (`onDelete: Cascade` on every FK); circular rules are impossible by construction (flat specificity levels). A post in several categories whose rules all match breaks the tie by the post's own editorial category order (`PostCategory.sort`), with the category slug as the final tie-break — deterministic with no new UI. `CATEGORY` scope is enabled for the post detail too, not just products and archives: during the discussion the motivating example was wrong (on this site "reviews" means something else — corrected by the user), and the decision stands on the mechanism, not on the example.
4. **Registry** — page types are a Prisma enum (`TemplatePageType`) plus a typed code registry in the templates module, each entry declaring the entity model, the context (detail/archive), the available dynamic sources, the route patterns to revalidate and the scopes the type admits; the Puck config reads it to build per-type fields. Adding a page type is mechanical: an enum value, a registry entry, at most one nullable column (the migration the new model needs anyway carries them).
5. **Dispatcher** — a shared server helper, `resolveTemplate(pageType, ref)`, called per route just before the hard-coded view: the catch-all for the post detail, `/shop/[categorySlug]/` and `/shop/[categorySlug]/[productSlug]/` for the product pages. The shop sub-routes (`download`, `submission`) stay untouched. How a matched template's `puckData` is hydrated with the entity's dynamic sources belongs to "Resolution pipeline, cache and security".
6. **Domain terms** — five entries written to `GLOSSARY.md` under the new "Page templates" section: Page template, Page type, Assignment rule, Dynamic value, Dynamic source. The last two are deliberately minimal; "Composing free text and dynamic values" may sharpen them.
7. **ADR-0057** written and indexed: `docs/adr/0057-page-templates-as-root-plus-version-with-scoped-assignment.md`.
8. **Effort language** — at this resolution the map and all tickets were rewritten in English (filenames included) for coherence with the repo's documentation; the throwaway research branches keep their findings as linked assets, untranslated.
9. **Fog absorbed** — "templates for the tag archive, blog index and shop listing" was waiting on this ticket: with the registry recipe decided, registering them is mechanical and leaves no decision, so it moves to the spec's post-v1 roadmap ("Assemble the final spec") instead of becoming a new wayfinder ticket. The line is cleared from the map's fog.

Frontier after this resolution: "Composing free text and dynamic values" and "Resolution pipeline, cache and security" (unblocked by this ticket).
